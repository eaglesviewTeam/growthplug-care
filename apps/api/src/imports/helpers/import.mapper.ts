import type { ImportBatchSummary, ImportEntity, ImportRowView, ImportStatus, PersonSummary } from '@growthplug-care/shared-types';
import { ROLLBACK_NOTE_PREFIX } from '../constants/import.constants';
import { IMPORT_DEFINITIONS } from '../definitions';

export interface BatchRow {
  id: string;
  entity: ImportEntity;
  fileName: string;
  status: ImportStatus;
  totalRows: number;
  validRows: number;
  invalidRows: number;
  importedRows: number;
  uploadedById: string;
  approvedById: string | null;
  approvedAt: Date | null;
  importedAt: Date | null;
  signOffNotes: string | null;
  createdAt: Date;
}

export function toBatchSummary(row: BatchRow, people: Map<string, PersonSummary>): ImportBatchSummary {
  return {
    id: row.id,
    entity: row.entity,
    entityLabel: IMPORT_DEFINITIONS[row.entity].label,
    fileName: row.fileName,
    status: row.status,
    totalRows: row.totalRows,
    validRows: row.validRows,
    invalidRows: row.invalidRows,
    importedRows: row.importedRows,
    uploadedBy: people.get(row.uploadedById) ?? null,
    approvedBy: row.approvedById ? (people.get(row.approvedById) ?? null) : null,
    approvedAt: row.approvedAt?.toISOString() ?? null,
    importedAt: row.importedAt?.toISOString() ?? null,
    signedOff: row.status === 'IMPORTED' && !!row.signOffNotes,
    rolledBack: row.status === 'REJECTED' && !!row.signOffNotes?.startsWith(ROLLBACK_NOTE_PREFIX),
    createdAt: row.createdAt.toISOString(),
  };
}

export function toRowView(row: { id: string; rowNumber: number; status: ImportRowView['status']; raw: unknown; errors: unknown; createdEntityId: string | null }): ImportRowView {
  return { id: row.id, rowNumber: row.rowNumber, status: row.status, raw: row.raw as Record<string, string>, errors: (row.errors as string[]) ?? [], createdEntityId: row.createdEntityId };
}
