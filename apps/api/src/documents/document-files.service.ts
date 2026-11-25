import { BadRequestException, Inject, Injectable, NotFoundException } from '@nestjs/common';
import { randomUUID } from 'crypto';
import type { Readable } from 'stream';
import { PrismaService } from '@growthplug-care/db';
import type { RequestUser } from '@growthplug-care/shared-types';
import { ALLOWED_EVIDENCE_TYPES, MAX_UPLOAD_BYTES } from '../evidence/constants/evidence.constants';
import type { UploadedFileInput } from '../evidence/evidence.service';
import { STORAGE_PROVIDER, type StorageProvider } from '../storage/interfaces/storage-provider.interface';
import { DOCUMENT_EVIDENCE_TYPE } from './constants/document.constants';

/** Stores and reads the file behind each version. These files never go through the generic evidence endpoints. */
@Injectable()
export class DocumentFilesService {
  constructor(
    private readonly prisma: PrismaService,
    @Inject(STORAGE_PROVIDER) private readonly storage: StorageProvider,
  ) {}

  /** Throws a plain-language error unless the file is an allowed type and size. */
  assertAllowed(file: UploadedFileInput | undefined): asserts file is UploadedFileInput {
    if (!file) throw new BadRequestException('Choose a file to upload.');
    const extension = file.originalname.split('.').pop()?.toLowerCase() ?? '';
    if (!ALLOWED_EVIDENCE_TYPES[file.mimetype]?.includes(extension)) {
      throw new BadRequestException('That file type is not allowed. Use PDF, Word, Excel, text or an image.');
    }
    if (file.size > MAX_UPLOAD_BYTES) throw new BadRequestException(`Files can be up to ${MAX_UPLOAD_BYTES / 1024 / 1024} MB.`);
  }

  /** Saves the file and the evidence row that points at it; returns the evidence id. */
  async store(user: RequestUser, file: UploadedFileInput, input: { title: string; careHomeId: string | null; versionId: string }): Promise<string> {
    const key = `${user.organisationId}/documents/${new Date().getUTCFullYear()}/${randomUUID()}`;
    await this.storage.save(key, file.buffer);
    const row = await this.prisma.evidence.create({
      data: {
        organisationId: user.organisationId,
        careHomeId: input.careHomeId,
        title: input.title.slice(0, 200),
        category: 'Document',
        fileName: sanitiseFileName(file.originalname),
        mimeType: file.mimetype,
        sizeBytes: file.size,
        storageKey: key,
        linkedEntityType: DOCUMENT_EVIDENCE_TYPE,
        linkedEntityId: input.versionId,
        uploadedById: user.id,
      },
    });
    return row.id;
  }

  /** The bytes of a version's file. The caller has already checked who may read it. */
  async open(organisationId: string, evidenceId: string | null): Promise<{ stream: Readable; fileName: string; mimeType: string }> {
    if (!evidenceId) throw new NotFoundException('This version has no file to download.');
    const row = await this.prisma.evidence.findFirst({ where: { id: evidenceId, organisationId } });
    if (!row) throw new NotFoundException('The file could not be found.');
    return { stream: await this.storage.read(row.storageKey), fileName: row.fileName, mimeType: row.mimeType };
  }

  /** Removes a stored file when the version that owned it could not be created. */
  async discard(evidenceId: string): Promise<void> {
    const row = await this.prisma.evidence.findFirst({ where: { id: evidenceId } });
    if (!row) return;
    await this.storage.remove(row.storageKey).catch(() => undefined);
    await this.prisma.evidence.delete({ where: { id: evidenceId } } as never).catch(() => undefined);
  }
}

function sanitiseFileName(name: string): string {
  return name.replace(/[^\w.\- ()]/g, '_').slice(-120);
}
