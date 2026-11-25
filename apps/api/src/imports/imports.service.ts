import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '@growthplug-care/db';
import {
  IMPORT_ENTITIES,
  IMPORT_ROW_STATUSES,
  IMPORT_STATUSES,
  hasPermission,
  type ImportBatchDetail,
  type ImportBatchSummary,
  type ImportEntity,
  type ImportAttachResult,
  type ImportAttachmentStatus,
  type ImportEntityView,
  type ImportFileInspection,
  type ImportPreview,
  type ImportRollbackCheck,
  type ImportRowView,
  type Paginated,
  type PersonSummary,
  type RequestUser,
} from '@growthplug-care/shared-types';
import { ActivityService } from '../activity/activity.service';
import { AuditService } from '../audit/audit.service';
import { Pagination } from '../common/dto/pagination.dto';
import { enumFilter, scopeToOrganisation, searchFilter } from '../common/helpers/organisation-scope.helper';
import { PERSON_SELECT, toPersonSummary } from '../common/helpers/person-summary.helper';
import { IMPORT_AUDIT_ENTITY, IMPORT_PREREQUISITES, MAX_IMPORT_BYTES, MAX_IMPORT_ROWS } from './constants/import.constants';
import { rollbackWindowEnd } from './helpers/import-rollback.helper';
import { buildTemplateCsv, buildTemplateWorkbook, type TemplateModel } from './helpers/import-template.helper';
import { readUpload, uploadKind, type ParsedUpload } from './helpers/spreadsheet.helper';
import { SpreadsheetError } from './helpers/xlsx-reader.helper';
import { IMPORT_DEFINITIONS } from './definitions';
import { CreateImportDto, ListImportRowsDto, ListImportsDto, RejectImportDto, SaveMappingDto, SignOffDto } from './dto/import.dto';
import { approvalBlock, canReject, REVALIDATABLE_STATUSES } from './helpers/import-approval.helper';
import { toCsv } from './helpers/csv.helper';
import { cleanMapping, missingRequiredColumns, packMapping, suggestMapping, unpackMapping } from './helpers/import-mapping.helper';
import { reconcile, signOffBlock } from './helpers/import-reconciliation.helper';
import { toBatchSummary, toRowView, type BatchRow } from './helpers/import.mapper';
import type { UploadedFileInput } from '../evidence/evidence.service';
import { ImportAttachmentsService } from './import-attachments.service';
import { ImportCommitService } from './import-commit.service';
import { ImportPreviewService } from './import-preview.service';
import { ImportRollbackService } from './import-rollback.service';
import { ImportValidationService } from './import-validation.service';

export interface UploadedImportFile {
  originalname: string;
  buffer: Buffer;
  size: number;
}

const CHUNK = 500;

/** The life of an import: upload, map, check, stage, approve, import, reconcile, sign off. */
@Injectable()
export class ImportsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly auditLog: AuditService,
    private readonly activity: ActivityService,
    private readonly validation: ImportValidationService,
    private readonly commit: ImportCommitService,
    private readonly previewer: ImportPreviewService,
    private readonly rollbacks: ImportRollbackService,
    private readonly attachments: ImportAttachmentsService,
  ) {}

  // ── reading ───────────────────────────────────────────────────────────────
  entities(): ImportEntityView[] {
    return IMPORT_ENTITIES.map((entity) => {
      const definition = IMPORT_DEFINITIONS[entity];
      return { entity, label: definition.label, description: definition.description, prerequisites: IMPORT_PREREQUISITES[entity], columns: definition.columns };
    });
  }

  template(entity: string, withExample: boolean, format: 'csv' | 'xlsx' = 'csv'): { fileName: string; content: Buffer | string; contentType: string } {
    const definition = IMPORT_DEFINITIONS[this.parseEntity(entity)];
    const model: TemplateModel = {
      entityLabel: definition.label,
      description: definition.description,
      prerequisites: IMPORT_PREREQUISITES[definition.entity].map((required) => IMPORT_DEFINITIONS[required].label),
      columns: definition.columns,
    };
    const baseName = `growthplug-care-${definition.entity.toLowerCase().replace(/_/g, '-')}-template`;
    if (format === 'xlsx') return { fileName: `${baseName}.xlsx`, content: buildTemplateWorkbook(model, withExample), contentType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' };
    return { fileName: `${baseName}.csv`, content: buildTemplateCsv(model, withExample), contentType: 'text/csv; charset=utf-8' };
  }

  /** What a chosen file holds, so the person can pick a sheet and see the headings before anything is stored. */
  inspect(file: UploadedImportFile | undefined, sheet?: string): ImportFileInspection {
    const parsed = this.read(file, sheet);
    return { fileName: (file as UploadedImportFile).originalname.slice(-200), sheetNames: parsed.sheetNames, sheetName: parsed.sheetName, columns: parsed.headers, rowCount: parsed.rows.length, sample: parsed.rows.slice(0, 5).map((cells) => parsed.headers.map((_, index) => cells[index] ?? '')) };
  }

  async list(user: RequestUser, query: ListImportsDto): Promise<Paginated<ImportBatchSummary>> {
    const where = {
      ...scopeToOrganisation(user.organisationId as string),
      ...enumFilter(query.status, IMPORT_STATUSES, 'status'),
      ...(query.entity ? { entity: query.entity as ImportEntity } : {}),
      ...searchFilter(query.search, ['fileName']),
    };
    const [rows, total] = await Promise.all([
      this.prisma.importBatch.findMany({ where, orderBy: { createdAt: 'desc' }, skip: query.skip, take: query.limit }),
      this.prisma.importBatch.count({ where }),
    ]);
    const people = await this.people(rows);
    return Pagination.of(rows.map((row) => toBatchSummary(row as BatchRow, people)), total, query) as unknown as Paginated<ImportBatchSummary>;
  }

  async get(user: RequestUser, id: string): Promise<ImportBatchDetail> {
    const row = await this.requireRow(user, id);
    const people = await this.people([row]);
    const skippedRows = await this.prisma.importRow.count({ where: { batchId: id, status: 'SKIPPED' } });
    const stored = unpackMapping(row.mapping);
    const reconciliation = reconcile({
      expectedTotal: row.expectedTotal,
      totalRows: row.totalRows,
      validRows: row.validRows,
      invalidRows: row.invalidRows,
      importedRows: row.importedRows,
      skippedRows,
      imported: row.status === 'IMPORTED',
    });
    const status = row.status;
    const mayCreate = hasPermission(user.access, 'dataImport:create');
    const mayApprove = hasPermission(user.access, 'dataImport:approve');
    const notOwn = row.uploadedById !== user.id;
    const rollbackEnds = row.importedAt ? rollbackWindowEnd(row.importedAt) : null;
    return {
      ...toBatchSummary(row as BatchRow, people),
      mapping: stored.fields,
      sourceColumns: stored.headers,
      expectedTotal: row.expectedTotal,
      signOffNotes: row.signOffNotes,
      sheetName: stored.sheetName,
      rollbackEndsAt: row.status === 'IMPORTED' && rollbackEnds ? rollbackEnds.toISOString() : null,
      reconciliation,
      guidance: await this.guidance(user.organisationId as string, row.entity),
      permissions: {
        canMap: mayCreate && REVALIDATABLE_STATUSES.includes(status),
        canValidate: mayCreate && REVALIDATABLE_STATUSES.includes(status),
        canStage: mayCreate && status === 'VALIDATED' && row.validRows > 0,
        canApprove: mayApprove && notOwn && status === 'STAGED',
        canImport: mayApprove && status === 'APPROVED',
        canSignOff: mayApprove && notOwn && status === 'IMPORTED' && !row.signOffNotes,
        canReject: (mayCreate || mayApprove) && canReject(status),
        canPreview: mayCreate && (REVALIDATABLE_STATUSES.includes(status) || status === 'APPROVED'),
        canRollback: mayApprove && notOwn && status === 'IMPORTED' && !!rollbackEnds && Date.now() <= rollbackEnds.getTime(),
        canAttachFiles: mayCreate && status === 'IMPORTED' && row.entity === 'DOCUMENTS',
      },
    };
  }

  async rows(user: RequestUser, id: string, query: ListImportRowsDto): Promise<Paginated<ImportRowView>> {
    await this.requireRow(user, id);
    const where = { batchId: id, ...enumFilter(query.status, IMPORT_ROW_STATUSES, 'status') };
    const [rows, total] = await Promise.all([
      this.prisma.importRow.findMany({ where, orderBy: { rowNumber: 'asc' }, skip: query.skip, take: query.limit }),
      this.prisma.importRow.count({ where }),
    ]);
    return Pagination.of(rows.map((row) => toRowView(row as never)), total, query) as unknown as Paginated<ImportRowView>;
  }

  /** The rows that did not make it, with the reasons, for the client to correct. */
  async exceptions(user: RequestUser, id: string): Promise<{ fileName: string; content: string }> {
    const row = await this.requireRow(user, id);
    const rows = await this.prisma.importRow.findMany({ where: { batchId: id, status: { in: ['INVALID', 'SKIPPED'] } }, orderBy: { rowNumber: 'asc' } });
    const { headers } = unpackMapping(row.mapping);
    const lines = rows.map((entry) => [entry.rowNumber, ((entry.errors as string[]) ?? []).join(' | '), ...headers.map((header) => (entry.raw as Record<string, string>)[header] ?? '')]);
    await this.auditLog.record(user, { action: 'import.exceptions_downloaded', entityType: IMPORT_AUDIT_ENTITY, entityId: id });
    return { fileName: `exceptions-${row.entity.toLowerCase().replace(/_/g, '-')}-${id.slice(0, 8)}.csv`, content: toCsv(['Row', 'Problems', ...headers], lines) };
  }

  /** A dry run of the import: what each row would do, with nothing written. */
  async preview(user: RequestUser, id: string): Promise<ImportPreview> {
    const row = await this.requireRow(user, id);
    const result = await this.previewer.preview(row, user.id);
    await this.auditLog.record(user, { action: 'import.previewed', entityType: IMPORT_AUDIT_ENTITY, entityId: id, metadata: { create: result.willCreate, skip: result.willSkip } });
    return result;
  }

  async rollbackCheck(user: RequestUser, id: string): Promise<ImportRollbackCheck> {
    return this.rollbacks.check(user, await this.requireRow(user, id));
  }

  async rollback(user: RequestUser, id: string, reason: string): Promise<ImportBatchDetail> {
    await this.rollbacks.rollback(user, await this.requireRow(user, id), reason);
    return this.get(user, id);
  }

  async attachmentStatus(user: RequestUser, id: string): Promise<ImportAttachmentStatus> {
    return this.attachments.status(await this.requireRow(user, id));
  }

  /** Adds files to imported documents, matched by the File name column. */
  async attachFiles(user: RequestUser, id: string, files: UploadedFileInput[] | undefined): Promise<ImportAttachResult> {
    return this.attachments.attach(user, await this.requireRow(user, id), files);
  }

  // ── lifecycle ─────────────────────────────────────────────────────────────
  async create(user: RequestUser, file: UploadedImportFile | undefined, dto: CreateImportDto): Promise<ImportBatchDetail> {
    const parsed = this.read(file, dto.sheet);
    const entity = this.parseEntity(dto.entity);
    if (!parsed.headers.length) throw new BadRequestException('The file is empty.');
    if (new Set(parsed.headers.map((header) => header.toLowerCase())).size !== parsed.headers.length) throw new BadRequestException('Two columns in the file have the same heading. Rename one and upload again.');
    if (parsed.headers.some((header) => !header)) throw new BadRequestException('Every column in the file needs a heading.');
    if (!parsed.rows.length) throw new BadRequestException('The file has headings but no records.');
    if (parsed.rows.length > MAX_IMPORT_ROWS) throw new BadRequestException(`A file can hold up to ${MAX_IMPORT_ROWS} records. Split it into smaller files.`);

    const organisationId = user.organisationId as string;
    const mapping = suggestMapping(IMPORT_DEFINITIONS[entity].columns, parsed.headers);
    const batch = await this.prisma.importBatch.create({
      data: { organisationId, entity, fileName: (file as UploadedImportFile).originalname.slice(-200), status: 'UPLOADED', mapping: packMapping(mapping, parsed.headers, parsed.sheetName), totalRows: parsed.rows.length, uploadedById: user.id, expectedTotal: dto.expectedTotal ?? null },
    });
    for (let start = 0; start < parsed.rows.length; start += CHUNK) {
      await this.prisma.importRow.createMany({
        data: parsed.rows.slice(start, start + CHUNK).map((cells, offset) => ({
          organisationId,
          batchId: batch.id,
          rowNumber: start + offset + 1,
          raw: Object.fromEntries(parsed.headers.map((header, index) => [header, cells[index] ?? ''])),
        })),
      });
    }
    await this.auditLog.record(user, { action: 'import.uploaded', entityType: IMPORT_AUDIT_ENTITY, entityId: batch.id, metadata: { entity, rows: parsed.rows.length } });
    return this.get(user, batch.id);
  }

  async saveMapping(user: RequestUser, id: string, dto: SaveMappingDto): Promise<ImportBatchDetail> {
    const row = await this.requireRow(user, id);
    this.assertEditable(row.status);
    const stored = unpackMapping(row.mapping);
    const headers = stored.headers;
    const mapping = cleanMapping(IMPORT_DEFINITIONS[row.entity].columns, headers, dto.mapping);
    await this.prisma.importBatch.update({ where: { id }, data: { mapping: packMapping(mapping, headers, stored.sheetName), status: 'UPLOADED', expectedTotal: dto.expectedTotal ?? row.expectedTotal, validRows: 0, invalidRows: 0 } });
    await this.prisma.importRow.updateMany({ where: { batchId: id }, data: { status: 'VALID', errors: [] } });
    await this.auditLog.record(user, { action: 'import.mapped', entityType: IMPORT_AUDIT_ENTITY, entityId: id });
    return this.get(user, id);
  }

  async validate(user: RequestUser, id: string): Promise<ImportBatchDetail> {
    const row = await this.requireRow(user, id);
    this.assertEditable(row.status);
    const definition = IMPORT_DEFINITIONS[row.entity];
    const missing = missingRequiredColumns(definition.columns, unpackMapping(row.mapping).fields);
    if (missing.length) throw new BadRequestException(`Match these columns before checking: ${missing.map((column) => column.label).join(', ')}.`);
    const { checks } = await this.validation.check(row, user.id);
    await this.storeChecks(id, checks);
    const invalidRows = checks.filter((check) => check.errors.length).length;
    await this.prisma.importBatch.update({ where: { id }, data: { status: 'VALIDATED', validRows: checks.length - invalidRows, invalidRows, importedRows: 0, approvedById: null, approvedAt: null } });
    await this.auditLog.record(user, { action: 'import.validated', entityType: IMPORT_AUDIT_ENTITY, entityId: id, metadata: { valid: checks.length - invalidRows, invalid: invalidRows } });
    return this.get(user, id);
  }

  async stage(user: RequestUser, id: string): Promise<ImportBatchDetail> {
    const row = await this.requireRow(user, id);
    if (row.status !== 'VALIDATED') throw new ConflictException('Check the file before sending it for approval.');
    if (row.validRows === 0) throw new ConflictException('There are no valid records to import. Correct the file and upload it again.');
    await this.prisma.importBatch.update({ where: { id }, data: { status: 'STAGED' } });
    await this.activity.add(user, user.organisationId as string, IMPORT_AUDIT_ENTITY, id, 'Sent for approval', 'STATUS_CHANGE');
    await this.auditLog.record(user, { action: 'import.staged', entityType: IMPORT_AUDIT_ENTITY, entityId: id });
    return this.get(user, id);
  }

  async approve(user: RequestUser, id: string): Promise<ImportBatchDetail> {
    const row = await this.requireRow(user, id);
    if (row.status !== 'STAGED') throw new ConflictException('Only a file that has been sent for approval can be approved.');
    const block = approvalBlock(row.uploadedById, user.id, 'approve');
    if (block) throw new ConflictException(block);
    await this.prisma.importBatch.update({ where: { id }, data: { status: 'APPROVED', approvedById: user.id, approvedAt: new Date() } });
    await this.activity.add(user, user.organisationId as string, IMPORT_AUDIT_ENTITY, id, 'Approved for import', 'STATUS_CHANGE');
    await this.auditLog.record(user, { action: 'import.approved', entityType: IMPORT_AUDIT_ENTITY, entityId: id });
    return this.get(user, id);
  }

  async reject(user: RequestUser, id: string, dto: RejectImportDto): Promise<ImportBatchDetail> {
    const row = await this.requireRow(user, id);
    if (!canReject(row.status)) throw new ConflictException('This import can no longer be rejected.');
    await this.prisma.importBatch.update({ where: { id }, data: { status: 'REJECTED', signOffNotes: dto.reason.trim() } });
    await this.activity.add(user, user.organisationId as string, IMPORT_AUDIT_ENTITY, id, `Rejected: ${dto.reason.trim()}`, 'STATUS_CHANGE');
    await this.auditLog.record(user, { action: 'import.rejected', entityType: IMPORT_AUDIT_ENTITY, entityId: id });
    return this.get(user, id);
  }

  async runImport(user: RequestUser, id: string): Promise<ImportBatchDetail> {
    const row = await this.requireRow(user, id);
    if (row.status === 'IMPORTED') throw new ConflictException('This file has already been imported.');
    if (row.status !== 'APPROVED') throw new ConflictException('The file must be approved before it is imported.');
    // Records may have changed since approval; a row that is no longer valid sends the file back for another look.
    const { checks } = await this.validation.check(row, user.id);
    const nowInvalid = checks.filter((check) => check.errors.length).length;
    if (nowInvalid !== row.invalidRows) {
      await this.storeChecks(id, checks);
      await this.prisma.importBatch.update({ where: { id }, data: { status: 'VALIDATED', validRows: checks.length - nowInvalid, invalidRows: nowInvalid, approvedById: null, approvedAt: null } });
      throw new ConflictException('Some records changed since approval, so the file was checked again and needs approving once more.');
    }
    try {
      const summary = await this.commit.run(row, user.id);
      await this.prisma.auditLog.createMany({
        data: summary.createdIds.map((created) => ({
          organisationId: row.organisationId,
          actorId: user.id,
          actorName: user.name,
          action: `${row.entity.toLowerCase()}.imported`,
          entityType: row.entity,
          entityId: created.id,
          metadata: { batchId: id },
        })),
      });
      await this.activity.add(user, row.organisationId, IMPORT_AUDIT_ENTITY, id, `Imported ${summary.importedRows} records, skipped ${summary.skippedRows}`, 'STATUS_CHANGE');
      await this.auditLog.record(user, { action: 'import.completed', entityType: IMPORT_AUDIT_ENTITY, entityId: id, metadata: { imported: summary.importedRows, skipped: summary.skippedRows } });
    } catch (error) {
      await this.prisma.importBatch.update({ where: { id }, data: { status: 'FAILED' } });
      await this.auditLog.record(user, { action: 'import.failed', entityType: IMPORT_AUDIT_ENTITY, entityId: id, metadata: { reason: error instanceof Error ? error.message.slice(0, 300) : 'unknown' } });
      throw new ConflictException('The import failed and nothing was saved. Check the file and try again, or ask support to look at the activity log.');
    }
    return this.get(user, id);
  }

  async signOff(user: RequestUser, id: string, dto: SignOffDto): Promise<ImportBatchDetail> {
    const row = await this.requireRow(user, id);
    if (row.status !== 'IMPORTED') throw new ConflictException('Only an imported file can be signed off.');
    if (row.signOffNotes) throw new ConflictException('This import has already been signed off.');
    const block = approvalBlock(row.uploadedById, user.id, 'sign off');
    if (block) throw new ConflictException(block);
    const expectedTotal = dto.expectedTotal ?? row.expectedTotal;
    const skippedRows = await this.prisma.importRow.count({ where: { batchId: id, status: 'SKIPPED' } });
    const problem = signOffBlock(reconcile({ expectedTotal, totalRows: row.totalRows, validRows: row.validRows, invalidRows: row.invalidRows, importedRows: row.importedRows, skippedRows, imported: true }));
    if (problem) throw new ConflictException(problem);
    await this.prisma.importBatch.update({ where: { id }, data: { signOffNotes: dto.notes.trim(), expectedTotal } });
    await this.activity.add(user, row.organisationId, IMPORT_AUDIT_ENTITY, id, `Signed off by ${user.name}: ${dto.notes.trim()}`, 'STATUS_CHANGE');
    await this.auditLog.record(user, { action: 'import.signed_off', entityType: IMPORT_AUDIT_ENTITY, entityId: id });
    return this.get(user, id);
  }

  // ── helpers ───────────────────────────────────────────────────────────────
  /** Reads a CSV or Excel upload, turning every spreadsheet problem into a plain 400 message. */
  private read(file: UploadedImportFile | undefined, sheet?: string): ParsedUpload {
    if (!file?.buffer?.length) throw new BadRequestException('Choose a CSV or Excel (.xlsx) file to upload.');
    if (file.size > MAX_IMPORT_BYTES) throw new BadRequestException(`The file is larger than ${MAX_IMPORT_BYTES / 1024 / 1024} MB. Split it into smaller files.`);
    try {
      uploadKind(file.originalname);
      return readUpload(file, sheet);
    } catch (error) {
      if (error instanceof SpreadsheetError) throw new BadRequestException(error.message);
      throw error;
    }
  }

  private parseEntity(value: string): ImportEntity {
    if (!(IMPORT_ENTITIES as readonly string[]).includes(value)) throw new BadRequestException('That kind of record cannot be imported.');
    return value as ImportEntity;
  }

  private assertEditable(status: string): void {
    if (!REVALIDATABLE_STATUSES.includes(status as never)) throw new ConflictException('This import can no longer be changed.');
  }

  private async requireRow(user: RequestUser, id: string) {
    const row = await this.prisma.importBatch.findFirst({ where: scopeToOrganisation(user.organisationId as string, { id }) });
    if (!row) throw new NotFoundException('Import not found.');
    return row;
  }

  private async storeChecks(batchId: string, checks: Array<{ id: string; errors: string[] }>): Promise<void> {
    for (let start = 0; start < checks.length; start += CHUNK) {
      await this.prisma.$transaction(
        checks.slice(start, start + CHUNK).map((check) => this.prisma.importRow.update({ where: { id: check.id }, data: { status: check.errors.length ? 'INVALID' : 'VALID', errors: check.errors, createdEntityId: null } })),
      );
    }
    void batchId;
  }

  private async people(rows: Array<{ uploadedById: string; approvedById: string | null }>): Promise<Map<string, PersonSummary>> {
    const ids = [...new Set(rows.flatMap((row) => [row.uploadedById, row.approvedById]).filter((id): id is string => !!id))];
    const users = ids.length ? await this.prisma.user.findMany({ where: { id: { in: ids } }, select: PERSON_SELECT }) : [];
    return new Map(users.map((person) => [person.id, toPersonSummary(person) as PersonSummary]));
  }

  /** Earlier entities that nothing has been imported for yet and that have no records. */
  private async guidance(organisationId: string, entity: ImportEntity): Promise<string[]> {
    const notes: string[] = [];
    for (const required of IMPORT_PREREQUISITES[entity]) {
      const imported = await this.prisma.importBatch.count({ where: { organisationId, entity: required, status: 'IMPORTED' } });
      if (imported) continue;
      const existing = required === 'REGIONS' ? await this.prisma.region.count({ where: { organisationId } }) : required === 'CARE_HOMES' ? await this.prisma.careHome.count({ where: { organisationId } }) : required === 'USERS' ? await this.prisma.user.count({ where: { organisationId } }) : 0;
      if (!existing) notes.push(`Import ${IMPORT_DEFINITIONS[required].label.toLowerCase()} first, so the records here can point at them.`);
    }
    return notes;
  }
}

