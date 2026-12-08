import type { RiskLevel } from '@growthplug-care/shared-types';

export const ACTION_ENTITY = 'CorrectiveAction';
export const ACTION_REFERENCE_PREFIX = 'ACT';
/** How long a new action gives its owner, by how serious the finding behind it is. */
export const DUE_DAYS_BY_PRIORITY: Record<RiskLevel, number> = { CRITICAL: 7, HIGH: 14, MEDIUM: 30, LOW: 60 };
/** Days given to put right something a verifier rejected. */
export const REJECTED_ACTION_DUE_DAYS = 3;
/** Days given when an action is reopened with no new date. */
export const REOPENED_ACTION_DUE_DAYS = 14;
export const ESCALATE_ACTION_AFTER_OVERDUE_DAYS = 7;
export const REPEAT_ESCALATION_AFTER_DAYS = 6;
export const ACTION_TITLE_LENGTH = 160;
/** Priority of the improvement action raised for an inspection item, by the item's rating. */
export const INSPECTION_RATING_PRIORITY: Record<string, RiskLevel> = { INADEQUATE: 'HIGH', REQUIRES_IMPROVEMENT: 'MEDIUM', GOOD: 'LOW', OUTSTANDING: 'LOW' };
