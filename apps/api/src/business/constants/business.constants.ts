export const BUDGET_ENTITY = 'BudgetLine';
export const CONTRACT_ENTITY = 'BusinessContract';
export const LICENCE_ENTITY = 'ItLicence';

export const CONTRACT_REFERENCE_PREFIX = 'CTR';

/** A contract shows as expiring once its term ends within this many days. */
export const CONTRACT_EXPIRING_DAYS = 90;
export const CONTRACT_NOTICE_MILESTONE_DAYS = { NOTICE_90: 90, NOTICE_60: 60, NOTICE_30: 30 } as const;

/** A licence shows as renewing within this many days of its renewal date. */
export const LICENCE_RENEWING_DAYS = 60;
export const LICENCE_MILESTONE_DAYS = { RENEWAL_60: 60, RENEWAL_30: 30 } as const;
export const WARRANTY_EXPIRING_DAYS = 60;

/** Spend at or above this share of the budget is a watch; above 100% is over. */
export const BUDGET_WATCH_PERCENT = 90;

/** Too early in the year for the run rate to mean anything. */
export const MINIMUM_FORECAST_DAYS = 30;

export const MAXIMUM_REFRESH_LINES = 500;
export const STATS_CONTRACT_SCAN_LIMIT = 500;
export const IT_ASSET_CATEGORY = 'IT_EQUIPMENT';
