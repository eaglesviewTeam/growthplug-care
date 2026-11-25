/** Entity name used for comments, history, tasks and the audit log. */
export const RISK_ENTITY = 'Risk';
export const RISK_REFERENCE_PREFIX = 'RSK';
/** Statuses that still need attention; a closed risk is history. */
export const ACTIVE_RISK_STATUSES = ['OPEN', 'MITIGATING'] as const;
/** Statuses that are still reviewed on a schedule. */
export const REVIEWED_RISK_STATUSES = ['OPEN', 'MITIGATING', 'ACCEPTED'] as const;
export const RISK_TITLE_LENGTH = 160;
/** Reminders for the same risk are at least this many days apart. */
export const REMINDER_REPEAT_DAYS = 6;
export const RISK_REMINDER_NOTIFICATION = 'risk.review-due';
export const RISK_OVERDUE_NOTIFICATION = 'risk.review-overdue';
