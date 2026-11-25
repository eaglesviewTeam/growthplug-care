export const CLEANING_CHECK_ENTITY = 'CleaningCheck';
export const CLEANING_SCHEDULE_ENTITY = 'CleaningSchedule';
export const OUTBREAK_ENTITY = 'IpcOutbreak';
export const IPC_AUDIT_ENTITY = 'IpcAudit';
export const OUTBREAK_REFERENCE_PREFIX = 'IPC';

/** A completed check passes at or above this score, and only when no critical line failed. */
export const CLEANING_PASS_MARK = 80;

/** A new IPC audit is due this many days after the last one unless the auditor says otherwise. */
export const IPC_AUDIT_INTERVAL_DAYS = 90;

/** Months of audit history in the trend. */
export const DEFAULT_TREND_MONTHS = 6;
export const MAX_TREND_MONTHS = 24;

export const DAY_MS = 86_400_000;

/** Longest checklist, to keep a check completable on a phone. */
export const MAX_CHECKLIST_ITEMS = 60;

export const OVERDUE_REMINDER_MARKER = 'Overdue reminder sent';
