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
  createdAt: string;
}

export interface ImportBatchDetail extends ImportBatchSummary {
  /** Target field key → source column header. */
  mapping: Record<string, string>;
  /** Headers found in the uploaded file, in order. */
  sourceColumns: string[];
  expectedTotal: number | null;
  signOffNotes: string | null;
  reconciliation: ImportReconciliation;
  /** Earlier entities with no imported batch and no records yet, so references may fail. */
  guidance: string[];
  permissions: { canMap: boolean; canValidate: boolean; canStage: boolean; canApprove: boolean; canImport: boolean; canSignOff: boolean; canReject: boolean };
}

export interface ImportRowView {
  id: string;
  rowNumber: number;
  status: ImportRowStatus;
  raw: Record<string, string>;
  errors: string[];
  createdEntityId: string | null;
}
