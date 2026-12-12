/** Entity name used for tasks, notes and links raised by the workforce module. */
export const WORKFORCE_ENTITY = 'Training';
export const WORKFORCE_TASK_SOURCE = 'Training';

/** Months between supervisions and appraisals. Only used to suggest the next due date. */
export const SUPERVISION_INTERVAL_MONTHS = 2;
export const APPRAISAL_INTERVAL_MONTHS = 12;

/** Days ahead when a registration or a review shows as due soon. */
export const REGISTRATION_DUE_SOON_DAYS = 30;
export const REVIEW_DUE_SOON_DAYS = 14;

/** Staff in these employment states are expected to keep up with training. */
export const ASSESSED_EMPLOYMENT_STATUSES = ['ACTIVE', 'ON_LEAVE'] as const;

export const WORKFORCE_REFERENCE_DAY_MS = 86_400_000;
export const BULK_RECORD_LIMIT = 200;
export const SWEEP_CRON = '45 6 * * *';
export const MAX_ASSESSED_PEOPLE = 2000;

/** The staff form that asks how a person is, and how long the wellbeing view looks back. */
export const STAFF_WELLBEING_FORM_KEY = 'staff-wellbeing';
export const ABSENCE_LOOKBACK_DAYS = 365;
export const SICKNESS_EPISODES_FLAG = 3;
/** A person with no wellbeing check-in for this many days is flagged. */
export const WELLBEING_CHECK_IN_STALE_DAYS = 120;
