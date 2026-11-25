import { CONTROL_EFFECTIVENESS_LEVELS, RISK_CATEGORIES, RISK_STATUSES, type ControlEffectiveness, type RiskBand } from '@growthplug-care/shared-types';

export const RISK_CATEGORY_OPTIONS = RISK_CATEGORIES.map((value) => ({ value, label: value }));

export const RISK_STATUS_TONES: Record<string, { tone: 'g' | 'a' | 'r' | 'b' | 'n'; label: string }> = {
  OPEN: { tone: 'r', label: 'Open' },
  MITIGATING: { tone: 'a', label: 'Being reduced' },
  ACCEPTED: { tone: 'b', label: 'Accepted' },
  CLOSED: { tone: 'n', label: 'Closed' },
};

export const RISK_STATUS_OPTIONS = RISK_STATUSES.map((value) => ({ value, label: RISK_STATUS_TONES[value].label }));

export const CONTROL_EFFECTIVENESS_LABELS: Record<ControlEffectiveness, string> = {
  NONE: 'No controls in place',
  WEAK: 'Weak: controls help a little',
  PARTIAL: 'Partial: controls help in part',
  STRONG: 'Strong: controls work well',
};

export const CONTROL_EFFECTIVENESS_OPTIONS = CONTROL_EFFECTIVENESS_LEVELS.map((value) => ({ value, label: CONTROL_EFFECTIVENESS_LABELS[value] }));

export const RISK_BAND_OPTIONS = [
  { value: 'LOW', label: 'Low' },
  { value: 'MEDIUM', label: 'Medium' },
  { value: 'HIGH', label: 'High' },
  { value: 'CRITICAL', label: 'Critical' },
];

/** Soft background and text colour tokens for each band, used by the heat map. */
export const RISK_BAND_STYLES: Record<RiskBand, { background: string; color: string }> = {
  LOW: { background: 'var(--green-soft)', color: 'var(--green)' },
  MEDIUM: { background: 'var(--blue-soft)', color: 'var(--blue)' },
  HIGH: { background: 'var(--amber-soft)', color: 'var(--amber)' },
  CRITICAL: { background: 'var(--red-soft)', color: 'var(--red)' },
};

export const RISK_BASIS_OPTIONS = [
  { value: 'inherent', label: 'Before controls (inherent)' },
  { value: 'residual', label: 'After controls (residual)' },
];

/** What each status change asks the person to explain. */
export const RISK_STATUS_CHANGE_COPY: Record<string, { title: string; label: string; button: string; required: boolean; done: string }> = {
  MITIGATING: { title: 'Start reducing this risk', label: 'Note (optional)', button: 'Mark as being reduced', required: false, done: 'Marked as being reduced.' },
  ACCEPTED: { title: 'Accept this risk', label: 'Why is it acceptable to live with this risk?', button: 'Accept the risk', required: true, done: 'Risk accepted.' },
  CLOSED: { title: 'Close this risk', label: 'Why is it no longer a risk?', button: 'Close the risk', required: true, done: 'Risk closed.' },
  OPEN: { title: 'Reopen this risk', label: 'Why is it being reopened?', button: 'Reopen', required: true, done: 'Risk reopened.' },
};

export const MIN_COMMENT_LENGTH = 3;
