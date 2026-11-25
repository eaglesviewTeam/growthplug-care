import type { EscalationTrigger } from '@growthplug-care/shared-types';

/** Activity entries that record an escalation already sent use this entity type, so the same item is never escalated twice by the same rule. */
export const ESCALATION_ENTITY = 'Escalation';
export const ESCALATION_NOTIFICATION_PREFIX = 'escalation.';
export const ESCALATION_RULE_NAME_LENGTH = 120;
export const MAX_ESCALATION_AFTER_DAYS = 365;
export const MAX_ESCALATION_NAMED_USERS = 20;

/** The text of an escalation notification. It never names the record, only says what kind of work is late. */
export const ESCALATION_MESSAGES: Record<EscalationTrigger, { type: string; title: string }> = {
  OVERDUE_ACTION: { type: 'escalation.overdue-action', title: 'A corrective action has been overdue for some time' },
  OVERDUE_AUDIT: { type: 'escalation.overdue-audit', title: 'An audit has been overdue for some time' },
  OVERDUE_COMPLIANCE_REVIEW: { type: 'escalation.overdue-compliance-review', title: 'A compliance review has been overdue for some time' },
  OVERDUE_TASK: { type: 'escalation.overdue-task', title: 'A task has been overdue for some time' },
  UNACKNOWLEDGED_POLICY: { type: 'escalation.unacknowledged-policy', title: 'A policy has not been acknowledged' },
  TRAINING_EXPIRED: { type: 'escalation.training-expired', title: 'Required training has expired' },
  RISK_REVIEW_OVERDUE: { type: 'escalation.risk-review-overdue', title: 'A risk review has been overdue for some time' },
  COMPLAINT_OVERDUE: { type: 'escalation.complaint-overdue', title: 'A complaint response is overdue' },
};
