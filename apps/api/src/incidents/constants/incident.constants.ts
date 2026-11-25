export const INCIDENT_ENTITY = 'Incident';
export const INCIDENT_REFERENCE_PREFIX = 'INC';
export const INCIDENT_TITLE_LENGTH = 160;
/** Days given to the investigator to finish, used for the task raised when triage is completed. */
export const INVESTIGATION_DUE_DAYS = 14;
/** Days to triage an incident that was escalated. */
export const ESCALATED_TRIAGE_DUE_DAYS = 1;
export const STANDARD_TRIAGE_DUE_DAYS = 2;
export const OPEN_INCIDENT_STATUSES = ['REPORTED', 'TRIAGE', 'INVESTIGATION', 'REVIEW', 'ACTION_MANAGEMENT'] as const;
/** Statuses where the report can still be corrected. */
export const EDITABLE_INCIDENT_STATUSES = OPEN_INCIDENT_STATUSES;
export const SETTLED_ACTION_STATUSES = ['VERIFIED', 'CLOSED', 'CANCELLED'] as const;
