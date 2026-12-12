export const CARE_FORM_ENTITY = 'CareForm';
export const CARE_RESPONSE_ENTITY = 'CareFormResponse';
export const CARE_FORM_ASSIGNMENT_ENTITY = 'CareFormAssignment';
export const STAFF_FORM_RESPONSE_ENTITY = 'StaffFormResponse';

/** How long after a completed form the next one falls due, by frequency. */
export const FORM_INTERVALS: Record<string, { days?: number; months?: number }> = {
  DAILY: { days: 1 },
  TWICE_DAILY: { days: 1 },
  WEEKLY: { days: 7 },
  MONTHLY: { months: 1 },
  QUARTERLY: { months: 3 },
  YEARLY: { months: 12 },
};
