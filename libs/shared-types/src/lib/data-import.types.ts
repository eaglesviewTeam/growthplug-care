import type { PersonSummary } from './organisation.types';

export const IMPORT_ENTITIES = ['REGIONS', 'CARE_HOMES', 'USERS', 'COMPLIANCE', 'AUDIT_TEMPLATES', 'ACTIONS', 'RISKS', 'INCIDENTS', 'COMPLAINTS', 'DOCUMENTS', 'TRAINING'] as const;
export type ImportEntity = (typeof IMPORT_ENTITIES)[number];

export const IMPORT_STATUSES = ['UPLOADED', 'VALIDATED', 'STAGED', 'APPROVED', 'IMPORTED', 'REJECTED', 'FAILED'] as const;
export type ImportStatus = (typeof IMPORT_STATUSES)[number];

export const IMPORT_ROW_STATUSES = ['VALID', 'INVALID', 'IMPORTED', 'SKIPPED'] as const;
export type ImportRowStatus = (typeof IMPORT_ROW_STATUSES)[number];

/** One column a file may carry for an entity. */
export interface ImportColumnView {
  key: string;
  label: string;
  required: boolean;
  description: string;
  example: string;
}

export interface ImportEntityView {
  entity: ImportEntity;
  label: string;
  description: string;
  /** Entities that should be imported (or already exist) before this one. */
  prerequisites: ImportEntity[];
  columns: ImportColumnView[];
}

export interface ImportReconciliation {
  expectedTotal: number | null;
  totalRows: number;
  validRows: number;
  invalidRows: number;
  importedRows: number;
  skippedRows: number;
  /** Null until an expected total is given. */
  matchesExpected: boolean | null;
  /** True when every row is accounted for: imported plus skipped equals the rows in the file. */
  accountedFor: boolean;
  /** Plain sentences describing anything that does not add up. */
  issues: string[];
}

export interface ImportBatchSummary {
  id: string;
  entity: ImportEntity;
  entityLabel: string;
  fileName: string;
  status: ImportStatus;
  totalRows: number;
  validRows: number;
  invalidRows: number;
  importedRows: number;
  uploadedBy: PersonSummary | null;
  approvedBy: PersonSummary | null;
  approvedAt: string | null;
  importedAt: string | null;
  signedOff: boolean;
  /** True when an imported file was undone within the rollback window. */
  rolledBack: boolean;
  createdAt: string;
}

export interface ImportBatchDetail extends ImportBatchSummary {
  /** Target field key → source column header. */
  mapping: Record<string, string>;
  /** Headers found in the uploaded file, in order. */
  sourceColumns: string[];
  expectedTotal: number | null;
  signOffNotes: string | null;
  /** The worksheet the records were read from, for an Excel upload; null for CSV. */
  sheetName: string | null;
  reconciliation: ImportReconciliation;
  /** Earlier entities with no imported batch and no records yet, so references may fail. */
  guidance: string[];
  permissions: { canMap: boolean; canValidate: boolean; canStage: boolean; canApprove: boolean; canImport: boolean; canSignOff: boolean; canReject: boolean; canPreview: boolean; canRollback: boolean; canAttachFiles: boolean };
  /** The last moment an imported file can be rolled back; null until it is imported. */
  rollbackEndsAt: string | null;
}

export interface ImportRowView {
  id: string;
  rowNumber: number;
  status: ImportRowStatus;
  raw: Record<string, string>;
  errors: string[];
  createdEntityId: string | null;
}

/** What a chosen file holds, shown before the batch is created so the right sheet can be picked. */
export interface ImportFileInspection {
  fileName: string;
  /** Visible worksheets of an Excel file; null for CSV. */
  sheetNames: string[] | null;
  sheetName: string | null;
  columns: string[];
  rowCount: number;
  /** The first few records, in column order. */
  sample: string[][];
}

export type ImportPreviewAction = 'CREATE' | 'SKIP';

export interface ImportPreviewRow {
  rowNumber: number;
  action: ImportPreviewAction;
  /** One plain sentence about what would be created, or why the row would be skipped. */
  summary: string;
  /** Extra things that would happen with it, for example a new category being created. */
  notes: string[];
  errors: string[];
}

/** A dry run: exactly what an import would do, with nothing written. The importer only ever creates records; it never changes existing ones. */
export interface ImportPreview {
  batchId: string;
  entity: ImportEntity;
  totalRows: number;
  willCreate: number;
  willSkip: number;
  /** Categories or courses that do not exist yet and would be created along the way. */
  newReferenceData: string[];
  rows: ImportPreviewRow[];
  /** True when more rows exist than are listed; the counts above always cover every row. */
  truncated: boolean;
}

export interface ImportRollbackBlocker {
  /** The imported record the problem is about, for example a home name and code. */
  record: string;
  reason: string;
}

export interface ImportRollbackCheck {
  allowed: boolean;
  /** Imported records that would be removed. */
  recordCount: number;
  windowEndsAt: string | null;
  /** Why it cannot go ahead, when the reason is about the batch rather than particular records. */
  cannotBecause: string | null;
  /** Record by record, what has changed or been attached since the import. */
  blockers: ImportRollbackBlocker[];
  /** Things the rollback leaves in place, such as categories created by the import. */
  notes: string[];
}

export interface ImportAwaitingFile {
  documentId: string;
  reference: string;
  title: string;
  fileName: string | null;
}

export interface ImportAttachmentStatus {
  documentsTotal: number;
  withFile: number;
  /** Documents with no file yet, up to 500. */
  awaitingFile: ImportAwaitingFile[];
  /** Documents whose File name column was empty, so they cannot be matched automatically. */
  withoutFileName: number;
}

export interface ImportAttachResult {
  matched: Array<{ fileName: string; documentReference: string }>;
  /** Uploaded files that matched no document by file name. */
  unmatchedFiles: string[];
  rejectedFiles: Array<{ fileName: string; reason: string }>;
  /** Documents that already had a file, which is never replaced. */
  alreadyHadFile: Array<{ fileName: string; documentReference: string }>;
  stillAwaitingFile: number;
}
