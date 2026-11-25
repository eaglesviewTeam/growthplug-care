import { CLASSIFICATION_STATUSES, IMPROVEMENT_PLAN_INPUTS, IMPROVEMENT_PLAN_INPUT_LABELS, IMPROVEMENT_PLAN_STATUSES, MANAGEMENT_REPORT_PERIODS, REGULATORY_STATUSES } from '@growthplug-care/shared-types';
import type { IntelligenceTab } from '../interfaces/intelligence.interface';

type Tone = 'g' | 'a' | 'r' | 'b' | 'n';

export const AI_REVIEW_NOTICE = 'AI can be wrong. Read it through and check the linked records before you rely on it. Nothing here is applied until a person decides.';
export const TEMPLATE_MODE_NOTE = 'No AI key is set up, so this was written from fixed templates and the figures only.';

export const INTELLIGENCE_TABS: IntelligenceTab[] = [
  { href: '/intelligence/evidence/', label: 'Evidence suggestions', permission: 'evidence:edit' },
  { href: '/intelligence/regulatory/', label: 'Regulatory updates', permission: 'insight:view' },
  { href: '/intelligence/plans/', label: 'Improvement plans', permission: 'insight:view' },
  { href: '/intelligence/reports/', label: 'Management reports', permission: 'insight:view' },
];

export const CLASSIFICATION_TONES: Record<string, { tone: Tone; label: string }> = {
  SUGGESTED: { tone: 'b', label: 'Waiting for review' },
  ACCEPTED: { tone: 'g', label: 'Accepted' },
  REJECTED: { tone: 'n', label: 'Rejected' },
};
export const CLASSIFICATION_STATUS_OPTIONS = CLASSIFICATION_STATUSES.map((value) => ({ value, label: CLASSIFICATION_TONES[value].label }));

export const REGULATORY_TONES: Record<string, { tone: Tone; label: string }> = {
  NEW: { tone: 'b', label: 'New' },
  REVIEWED: { tone: 'a', label: 'Reviewed' },
  ACTIONED: { tone: 'g', label: 'Actioned' },
  DISMISSED: { tone: 'n', label: 'Dismissed' },
};
export const REGULATORY_STATUS_OPTIONS = REGULATORY_STATUSES.map((value) => ({ value, label: REGULATORY_TONES[value].label }));

/** Mirrors the server's allowed moves so only valid buttons show. */
export const REGULATORY_MOVES: Record<string, Array<{ to: string; label: string; danger?: boolean }>> = {
  NEW: [{ to: 'REVIEWED', label: 'Mark as reviewed' }, { to: 'DISMISSED', label: 'Dismiss', danger: true }],
  REVIEWED: [{ to: 'ACTIONED', label: 'Mark as actioned' }, { to: 'DISMISSED', label: 'Dismiss', danger: true }, { to: 'NEW', label: 'Move back to new' }],
  ACTIONED: [{ to: 'REVIEWED', label: 'Reopen for review' }],
  DISMISSED: [{ to: 'NEW', label: 'Reopen' }],
};
export const REGULATORY_VIEW_OPTIONS = [
  { value: '', label: 'All updates' },
  { value: 'effectiveSoon', label: 'Taking effect within 30 days' },
] as const;

export const PLAN_TONES: Record<string, { tone: Tone; label: string }> = {
  DRAFT: { tone: 'n', label: 'Draft' },
  APPROVED: { tone: 'b', label: 'Approved' },
  IN_PROGRESS: { tone: 'a', label: 'In progress' },
  COMPLETED: { tone: 'g', label: 'Completed' },
  CANCELLED: { tone: 'n', label: 'Cancelled' },
};
export const PLAN_STATUS_OPTIONS = IMPROVEMENT_PLAN_STATUSES.map((value) => ({ value, label: PLAN_TONES[value].label }));
export const PLAN_INPUT_OPTIONS = IMPROVEMENT_PLAN_INPUTS.map((value) => ({ value, label: IMPROVEMENT_PLAN_INPUT_LABELS[value] }));

export const REPORT_PERIOD_LABELS: Record<string, string> = {
  'last-30-days': 'Last 30 days',
  'last-quarter': 'Last 3 months',
  'year-to-date': 'Year so far',
};
export const REPORT_PERIOD_OPTIONS = MANAGEMENT_REPORT_PERIODS.map((value) => ({ value, label: REPORT_PERIOD_LABELS[value] }));

export const EMPTY_REGULATORY_FORM = { title: '', source: '', sourceUrl: '', summary: '', body: '', publishedAt: '', effectiveDate: '' };
export const IMPORT_SAMPLE_CSV = 'title,source,summary,effective date,url\nNew guidance on medicines storage,CQC,Short plain summary of the change,2026-09-01,https://example.org/guidance';

/** Words for a 0 to 1 score, so the number is never the only signal. */
export function confidenceLabel(value: number): string {
  if (value >= 0.7) return 'High';
  if (value >= 0.4) return 'Medium';
  return 'Low';
}
