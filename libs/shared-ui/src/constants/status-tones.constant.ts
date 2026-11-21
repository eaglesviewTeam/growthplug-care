import type { Tone } from '../interfaces/ui.interface';

export const COMPLIANCE_STATUS_TONES: Record<string, { tone: Tone; label: string }> = {
  COMPLIANT: { tone: 'g', label: 'Compliant' },
  PARTIALLY_COMPLIANT: { tone: 'a', label: 'Partly compliant' },
  NON_COMPLIANT: { tone: 'r', label: 'Not compliant' },
  UNDER_REVIEW: { tone: 'b', label: 'Waiting for approval' },
  NOT_ASSESSED: { tone: 'n', label: 'Not assessed yet' },
  NOT_APPLICABLE: { tone: 'n', label: 'Not applicable' },
  EXPIRED: { tone: 'r', label: 'Expired' },
};

export const RISK_LEVEL_TONES: Record<string, { tone: Tone; label: string }> = {
  LOW: { tone: 'g', label: 'Low' },
  MEDIUM: { tone: 'b', label: 'Medium' },
  HIGH: { tone: 'a', label: 'High' },
  CRITICAL: { tone: 'r', label: 'Critical' },
};

export const TASK_STATUS_TONES: Record<string, { tone: Tone; label: string }> = {
  OPEN: { tone: 'b', label: 'To do' },
  IN_PROGRESS: { tone: 'a', label: 'In progress' },
  COMPLETED: { tone: 'g', label: 'Done' },
  CANCELLED: { tone: 'n', label: 'Cancelled' },
};

export const APPROVAL_STATUS_TONES: Record<string, { tone: Tone; label: string }> = {
  PENDING: { tone: 'b', label: 'Waiting for approval' },
  APPROVED: { tone: 'g', label: 'Approved' },
  RETURNED: { tone: 'a', label: 'Returned' },
};

export const ACCOUNT_STATUS_TONES: Record<string, { tone: Tone; label: string }> = {
  ACTIVE: { tone: 'g', label: 'Active' },
  INVITED: { tone: 'b', label: 'Invited' },
  DEACTIVATED: { tone: 'n', label: 'Deactivated' },
};

export const VERIFICATION_TONES: Record<string, { tone: Tone; label: string }> = {
  PENDING: { tone: 'a', label: 'Not checked yet' },
  VERIFIED: { tone: 'g', label: 'Verified' },
  REJECTED: { tone: 'r', label: 'Rejected' },
};

export const SCORE_GOOD_THRESHOLD = 90;
export const SCORE_FAIR_THRESHOLD = 75;

export const AUDIT_STATUS_TONES: Record<string, { tone: Tone; label: string }> = {
  SCHEDULED: { tone: 'b', label: 'Scheduled' },
  IN_PROGRESS: { tone: 'a', label: 'In progress' },
  SUBMITTED: { tone: 'b', label: 'Waiting for review' },
  APPROVED: { tone: 'g', label: 'Approved' },
  RETURNED: { tone: 'a', label: 'Sent back' },
  CANCELLED: { tone: 'n', label: 'Cancelled' },
};

export const ACTION_STATUS_TONES: Record<string, { tone: Tone; label: string }> = {
  OPEN: { tone: 'r', label: 'Needs an owner' },
  ASSIGNED: { tone: 'b', label: 'Assigned' },
  IN_PROGRESS: { tone: 'a', label: 'In progress' },
  SUBMITTED: { tone: 'b', label: 'Waiting for verification' },
  VERIFIED: { tone: 'g', label: 'Verified' },
  CLOSED: { tone: 'g', label: 'Closed' },
  REJECTED: { tone: 'r', label: 'Returned for correction' },
  CANCELLED: { tone: 'n', label: 'Cancelled' },
  REOPENED: { tone: 'a', label: 'Reopened' },
};

export const AUDIT_RESULT_TONES: Record<string, { tone: Tone; label: string }> = {
  PASS: { tone: 'g', label: 'Pass' },
  FAIL: { tone: 'r', label: 'Fail' },
};

export const TEMPLATE_STATUS_TONES: Record<string, { tone: Tone; label: string }> = {
  DRAFT: { tone: 'a', label: 'Draft' },
  PUBLISHED: { tone: 'g', label: 'In use' },
  ARCHIVED: { tone: 'n', label: 'Retired' },
};
