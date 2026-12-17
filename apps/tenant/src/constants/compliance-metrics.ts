import type { AttentionSource, AttentionState } from '@growthplug-care/shared-types';
import type { StatusBadgeProps } from '@growthplug-care/shared-ui';

/** What each general compliance metric tells you, shown under its number. */
export const COMPLIANCE_METRIC_PURPOSE = {
  overall: 'Share of applicable requirements marked compliant',
  compliant: 'Requirements meeting expectations',
  partlyCompliant: 'Requirements with outstanding gaps',
  notCompliant: 'Requirements failing to meet expectations',
  awaitingApproval: 'Reviews submitted for verification',
  notAssessed: 'Requirements awaiting assessment',
  overdueReviews: 'Reviews past their due dates',
} as const;

export const ATTENTION_SOURCE_LABELS: Record<AttentionSource, string> = { ACTION: 'Action', AUDIT: 'Audit', APPROVAL: 'Inspection' };
export const ATTENTION_STATE_TONES: Record<AttentionState, { tone: StatusBadgeProps['tone']; label: string }> = {
  OVERDUE: { tone: 'r', label: 'Overdue' },
  DUE_SOON: { tone: 'a', label: 'Due soon' },
  PENDING: { tone: 'b', label: 'Waiting for approval' },
};

/** Where each "Needs attention" entry opens. */
export const ATTENTION_LINKS: Record<AttentionSource, (id: string) => string> = {
  ACTION: (id) => `/actions/detail/?id=${id}`,
  AUDIT: (id) => `/audits/detail/?id=${id}`,
  APPROVAL: (id) => `/compliance/cqc/assessments/detail/?id=${id}`,
};

/** The mini tabs that split the compliance overview into short views. */
export const OVERVIEW_TABS = [
  { value: 'summary', label: 'Summary' },
  { value: 'attention', label: 'Needs attention' },
] as const;

export type OverviewTab = (typeof OVERVIEW_TABS)[number]['value'];
