import type { RiskLevel } from '@growthplug-care/shared-types';

export const WORK_ORDER_ENTITY = 'WorkOrder';
export const SCHEDULE_ENTITY = 'MaintenanceSchedule';
export const WORK_ORDER_REFERENCE_PREFIX = 'WO';

/** Days allowed to finish a job once it is reported, by priority. */
export const DUE_DAYS_BY_PRIORITY: Record<RiskLevel, number> = {
  CRITICAL: 1,
  HIGH: 3,
  MEDIUM: 14,
  LOW: 30,
};

/** Planned maintenance that comes due within this many days counts as "due soon". */
export const PREVENTIVE_DUE_SOON_DAYS = 7;

/** Faults at these priorities notify the home manager and maintenance leads straight away. */
export const URGENT_PRIORITIES: RiskLevel[] = ['HIGH', 'CRITICAL'];

/** Warranty expiry and service dates are flagged this many days ahead. */
export const ASSET_REMINDER_DAYS = 30;

/** A person's own fault reports shown to them, newest first. */
export const MY_REPORTS_LIMIT = 50;

export const MAX_CHECKLIST_ITEMS = 60;
