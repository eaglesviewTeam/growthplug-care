import type { RiskLevel } from '@growthplug-care/shared-types';

export const ACTION_ENTITY = 'CorrectiveAction';
export const ACTION_REFERENCE_PREFIX = 'ACT';
/**
 * How long a new action gives its owner, by how serious the risk behind it is, until the organisation sets its own
 * service levels. Critical three days, high two weeks, medium four weeks, low three months.
 */
export const DEFAULT_SLA_DAYS_BY_LEVEL: Record<RiskLevel, number> = { CRITICAL: 3, HIGH: 14, MEDIUM: 28, LOW: 90 };
export const SLA_MAX_DAYS = 730;
/** The longest a ticked-off checklist can take an action's progress before the owner submits it. */
export const CHECKLIST_PROGRESS_CAP = 99;
export const CHECKLIST_KINDS = ['PLAN', 'VERIFICATION'] as const;
export const CHECKLIST_LABEL_LENGTH = 300;
export const CHECKLIST_MAX_ITEMS = 40;
/** Days given to put right something a verifier rejected. */
export const REJECTED_ACTION_DUE_DAYS = 3;
/** Days given when an action is reopened with no new date. */
export const REOPENED_ACTION_DUE_DAYS = 14;
export const ESCALATE_ACTION_AFTER_OVERDUE_DAYS = 7;
export const REPEAT_ESCALATION_AFTER_DAYS = 6;
export const ACTION_TITLE_LENGTH = 160;
/** Priority of the improvement action raised for an inspection item, by the item's rating. */
export const INSPECTION_RATING_PRIORITY: Record<string, RiskLevel> = { INADEQUATE: 'HIGH', REQUIRES_IMPROVEMENT: 'MEDIUM', GOOD: 'LOW', OUTSTANDING: 'LOW' };

/** The most reports, mock inspections or audits offered in the reference list. */
export const ACTION_REFERENCE_OPTIONS_LIMIT = 50;
