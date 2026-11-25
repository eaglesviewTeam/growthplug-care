export const CONTINUITY_PLAN_ENTITY = 'ContinuityPlan';
export const PREPAREDNESS_CHECK_ENTITY = 'PreparednessCheck';
export const CONTINUITY_REFERENCE_PREFIX = 'BCP';

export const DAY_MS = 86_400_000;

/** A preparedness check this close to its date counts as due soon, and gets a task. */
export const CHECK_DUE_SOON_DAYS = 7;
/** Plan test and review dates count as due soon this far ahead. */
export const PLAN_DUE_SOON_DAYS = 30;
/** Owners are reminded about a plan test or review this many days ahead. */
export const PLAN_REMINDER_LEAD_DAYS = 14;
/** A check that failed comes round again sooner than its normal frequency. */
export const RETEST_DAYS_AFTER_FAIL = 14;
/** When a plan is approved without dates, it is next tested and reviewed after a year. */
export const DEFAULT_PLAN_TEST_INTERVAL_DAYS = 365;
export const DEFAULT_PLAN_REVIEW_INTERVAL_DAYS = 365;

/** A later version of a plan shares its first version's reference with this suffix, for example BCP-2026-0003-v2. */
export const VERSION_SUFFIX = '-v';

export const DRILL_CHECK_TYPES = ['FIRE_DRILL', 'EVACUATION_DRILL'] as const;
