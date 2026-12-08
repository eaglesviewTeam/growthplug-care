import { CARE_ACTIVITY_OUTCOMES, CARE_ACTIVITY_STATE_LABELS, WEEKDAY_LABELS } from '@growthplug-care/shared-types';

export const ACTIVITY_STATE_TONES = {
  DUE: { tone: 'n' as const, label: CARE_ACTIVITY_STATE_LABELS.DUE },
  OVERDUE: { tone: 'r' as const, label: CARE_ACTIVITY_STATE_LABELS.OVERDUE },
  DONE: { tone: 'g' as const, label: CARE_ACTIVITY_STATE_LABELS.DONE },
  NOT_DONE: { tone: 'a' as const, label: CARE_ACTIVITY_STATE_LABELS.NOT_DONE },
  REFUSED: { tone: 'a' as const, label: CARE_ACTIVITY_STATE_LABELS.REFUSED },
};
export const OUTCOME_OPTIONS = CARE_ACTIVITY_OUTCOMES.map((value) => ({ value, label: CARE_ACTIVITY_STATE_LABELS[value] }));
export const WEEKDAY_OPTIONS = WEEKDAY_LABELS.map((label, value) => ({ value: String(value), label }));
export const EMPTY_ACTIVITY = { title: '', instructions: '', dueTime: '', days: WEEKDAY_LABELS.map((_, value) => String(value)) };
