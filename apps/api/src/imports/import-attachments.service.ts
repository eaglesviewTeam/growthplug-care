import { BadRequestException, ConflictException, Injectable } from '@nestjs/common';
import { PrismaService } from '@growthplug-care/db';
import type { ImportAttachResult, ImportAttachmentStatus, ImportEntity, ImportStatus, RequestUser } from '@growthplug-care/shared-types';
import { AuditService } from '../audit/audit.service';
import { DocumentFilesService } from '../documents/document-files.service';
import { extractText } from '../documents/helpers/text-extraction.helper';
import { ALLOWED_EVIDENCE_TYPES } from '../evidence/constants/evidence.constants';
import type { UploadedFileInput } from '../evidence/evidence.service';
import { IMPORT_AUDIT_ENTITY, MAX_ATTACH_FILES } from './constants/import.constants';
import { matchUploads, normaliseFileName, type AttachDocument } from './helpers/import-file-matcher.helper';

export interface AttachBatch {
  id: string;
  organisationId: string;
  entity: ImportEntity;
  status: ImportStatus;
}

const AWAITING_LIMIT = 500;

/** Adds the files for documents that were imported as details only, matching them by the File name column. */
@Injectable()
export class ImportAttachmentsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly auditLog: AuditService,
    private readonly files: DocumentFilesService,
  ) {}

  async status(batch: AttachBatch): Promise<ImportAttachmentStatus> {
    this.assertReady(batch);
    const documents = await this.documents(batch);
    const awaiting = documents.filter((document) => !document.hasFile);
    return {
      documentsTotal: documents.length,
      withFile: documents.length - awaiting.length,
      awaitingFile: awaiting.slice(0, AWAITING_LIMIT).map((document) => ({ documentId: document.documentId, reference: document.reference, title: document.title, fileName: document.fileName })),
      withoutFileName: awaiting.filter((document) => !document.fileName?.trim()).length,
    };
  }

  async attach(user: RequestUser, batch: AttachBatch, uploads: UploadedFileInput[] | undefined): Promise<ImportAttachResult> {
    this.assertReady(batch);
    if (!uploads?.length) throw new BadRequestException('Choose the files to attach.');
    if (uploads.length > MAX_ATTACH_FILES) throw new BadRequestException(`Attach up to ${MAX_ATTACH_FILES} files at a time.`);
    const documents = await this.documents(batch);

    const rejected: ImportAttachResult['rejectedFiles'] = [];
    const usable: UploadedFileInput[] = [];
    for (const upload of uploads) {
      const file = { ...upload, mimetype: this.mimeTypeFor(upload) };
      try {
        this.files.assertAllowed(file);
        usable.push(file);
      } catch (error) {
        rejected.push({ fileName: upload.originalname, reason: error instanceof Error ? error.message : 'That file cannot be used.' });
      }
    }

    const outcome = matchUploads(usable.map((file) => ({ name: file.originalname })), documents);
    const result: ImportAttachResult = {
      matched: [],
      unmatchedFiles: outcome.unmatchedUploads.map((index) => usable[index].originalname),
      rejectedFiles: [...rejected, ...outcome.repeatedUploads.map((index) => ({ fileName: usable[index].originalname, reason: 'The same file name was chosen twice. Only the first was used.' }))],
      alreadyHadFile: outcome.alreadyHadFile.map((match) => ({ fileName: usable[match.uploadIndex].originalname, documentReference: match.document.reference })),
      stillAwaitingFile: 0,
    };
    for (const match of outcome.matches) {
      const file = usable[match.uploadIndex];
      const stored = await this.store(user, file, match.document);
      if (stored) result.matched.push({ fileName: file.originalname, documentReference: match.document.reference });
      else result.alreadyHadFile.push({ fileName: file.originalname, documentReference: match.document.reference });
    }
    result.stillAwaitingFile = documents.length - documents.filter((document) => document.hasFile).length - result.matched.length;
    await this.auditLog.record(user, { action: 'import.files_attached', entityType: IMPORT_AUDIT_ENTITY, entityId: batch.id, metadata: { attached: result.matched.length, unmatched: result.unmatchedFiles.length, rejected: result.rejectedFiles.length } });
    return result;
  }

  /** Saves the file and links it to the document's first version, unless a file arrived in the meantime. */
  private async store(user: RequestUser, file: UploadedFileInput, document: AttachDocument): Promise<boolean> {
    const evidenceId = await this.files.store(user, file, { title: `${document.title} (version 1)`, careHomeId: document.careHomeId, versionId: document.versionId });
    const extractedText = await extractText(file.buffer, file.mimetype, file.originalname);
    const updated = await this.prisma.documentVersion.updateMany({ where: { id: document.versionId, evidenceId: null }, data: { evidenceId, mimeType: file.mimetype, extractedText } });
    if (!updated.count) {
      await this.files.discard(evidenceId);
      return false;
    }
    await this.auditLog.record(user, { action: 'document.file_attached', entityType: 'Document', entityId: document.documentId, careHomeId: document.careHomeId, metadata: { via: 'import' } });
    return true;
  }

  private assertReady(batch: AttachBatch): void {
    if (batch.entity !== 'DOCUMENTS') throw new BadRequestException('Only imported documents have files to attach.');
    if (batch.status !== 'IMPORTED') throw new ConflictException('Import the documents first, then attach their files.');
  }

  /** The imported documents and the state of their first version. */
  private async documents(batch: AttachBatch): Promise<AttachDocument[]> {
    const rows = await this.prisma.importRow.findMany({ where: { batchId: batch.id, status: 'IMPORTED', createdEntityId: { not: null } }, select: { createdEntityId: true } });
    const ids = rows.map((row) => row.createdEntityId as string);
    if (!ids.length) return [];
    const documents = await this.prisma.document.findMany({ where: { id: { in: ids }, organisationId: batch.organisationId }, select: { id: true, reference: true, title: true, careHomeId: true, versions: { where: { versionNumber: 1 }, select: { id: true, fileName: true, evidenceId: true } } } });
    return documents.flatMap((document) => {
      const version = document.versions[0];
      return version ? [{ documentId: document.id, versionId: version.id, reference: document.reference, title: document.title, careHomeId: document.careHomeId, fileName: version.fileName, hasFile: !!version.evidenceId }] : [];
    });
  }

  /** Browsers sometimes send a generic type for known files, so the type is taken from the file name when that is clearer. */
  private mimeTypeFor(file: UploadedFileInput): string {
    const extension = normaliseFileName(file.originalname).split('.').pop() ?? '';
    if (ALLOWED_EVIDENCE_TYPES[file.mimetype]?.includes(extension)) return file.mimetype;
    return Object.entries(ALLOWED_EVIDENCE_TYPES).find(([, extensions]) => extensions.includes(extension))?.[0] ?? file.mimetype;
  }
}
