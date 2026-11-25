import type { ImportRowStatus, ImportStatus } from '@growthplug-care/shared-types';
import type { StatusBadgeProps } from '@growthplug-care/shared-ui';

export const IMPORT_STEPS = ['Upload', 'Match columns', 'Check', 'Approve', 'Import', 'Sign off'] as const;

/** The step a batch is on, counted from 0, for the stepper. */
export const IMPORT_STEP_BY_STATUS: Record<ImportStatus, number> = {
  UPLOADED: 1,
  VALIDATED: 2,
  STAGED: 3,
  APPROVED: 4,
  IMPORTED: 5,
  REJECTED: 0,
  FAILED: 4,
};

export const IMPORT_STATUS_LABELS: Record<ImportStatus, { tone: StatusBadgeProps['tone']; label: string }> = {
  UPLOADED: { tone: 'n', label: 'Uploaded' },
  VALIDATED: { tone: 'b', label: 'Checked' },
  STAGED: { tone: 'a', label: 'Waiting for approval' },
  APPROVED: { tone: 'b', label: 'Approved' },
  IMPORTED: { tone: 'g', label: 'Imported' },
  REJECTED: { tone: 'n', label: 'Rejected' },
  FAILED: { tone: 'r', label: 'Failed' },
};

export const IMPORT_STATUS_OPTIONS = (Object.keys(IMPORT_STATUS_LABELS) as ImportStatus[]).map((value) => ({ value, label: IMPORT_STATUS_LABELS[value].label }));

export const ROW_STATUS_OPTIONS: Array<{ value: ImportRowStatus | ''; label: string }> = [
  { value: 'INVALID', label: 'Rows with problems' },
  { value: 'SKIPPED', label: 'Skipped rows' },
  { value: 'VALID', label: 'Rows ready to import' },
  { value: 'IMPORTED', label: 'Imported rows' },
  { value: '', label: 'All rows' },
];

export const ACCEPTED_IMPORT_FILES = '.csv,.xlsx,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';

/** What the attach-files step accepts: the same kinds of file as every other upload. */
export const ACCEPTED_DOCUMENT_FILES = '.pdf,.doc,.docx,.xls,.xlsx,.csv,.txt,.jpg,.jpeg,.png,.webp';

export const MAX_ATTACH_FILES = 50;
export const MIN_ROLLBACK_REASON_LENGTH = 10;
