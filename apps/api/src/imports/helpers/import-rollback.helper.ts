import type { ImportRollbackBlocker, ImportStatus } from '@growthplug-care/shared-types';
import { ROLLBACK_WINDOW_DAYS } from '../constants/import.constants';

const DAY = 86_400_000;

export const rollbackWindowEnd = (importedAt: Date): Date => new Date(importedAt.getTime() + ROLLBACK_WINDOW_DAYS * DAY);

export interface RollbackBatchState {
  status: ImportStatus;
  importedAt: Date | null;
  uploadedById: string;
  /** The person who pressed Import, from the audit trail; null when it cannot be found. */
  importedById: string | null;
}

/** Null when the person may roll the batch back now, otherwise the reason they may not. */
export function rollbackBatchBlock(batch: RollbackBatchState, personId: string, now: Date): string | null {
  if (batch.status !== 'IMPORTED' || !batch.importedAt) return 'Only a file that has been imported can be rolled back.';
  if (now.getTime() > rollbackWindowEnd(batch.importedAt).getTime()) return `The ${ROLLBACK_WINDOW_DAYS} days allowed for rolling back this import have passed. Correct the records by hand instead.`;
  if (batch.uploadedById === personId) return 'The person who uploaded a file cannot roll back their own import. Ask a colleague.';
  if (batch.importedById === personId) return 'The person who ran the import cannot roll it back. Ask a colleague.';
  return null;
}

/** True when a record was changed after the import wrote it. Records are written before the import time is stamped. */
export const editedSince = (record: { updatedAt: Date }, importedAt: Date): boolean => record.updatedAt.getTime() > importedAt.getTime();

export function pluralise(count: number, singular: string, plural = `${singular}s`): string {
  return `${count} ${count === 1 ? singular : plural}`;
}

/** Turns "record id → reasons" into one line per reason, using each record's own words. */
export function toBlockers(labels: Map<string, string>, reasons: Map<string, string[]>): ImportRollbackBlocker[] {
  const blockers: ImportRollbackBlocker[] = [];
  for (const [id, list] of reasons) for (const reason of new Set(list)) blockers.push({ record: labels.get(id) ?? id, reason });
  return blockers;
}

export function addReason(reasons: Map<string, string[]>, id: string, reason: string): void {
  reasons.set(id, [...(reasons.get(id) ?? []), reason]);
}

/** A name for a record that has been rolled back, so its code or email can be used again by a new import. */
export const retiredValue = (value: string, id: string): string => `${value}~rolled-back-${id.slice(0, 8)}`;
export const retiredEmail = (id: string): string => `rolled-back-${id.slice(0, 8)}@removed.invalid`;
