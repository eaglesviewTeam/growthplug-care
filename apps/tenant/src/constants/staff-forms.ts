import { STAFF_FORM_STATE_LABELS } from '@growthplug-care/shared-types';

export const STAFF_FORM_STATE_TONES = {
  OVERDUE: { tone: 'r' as const, label: STAFF_FORM_STATE_LABELS.OVERDUE },
  DUE: { tone: 'a' as const, label: STAFF_FORM_STATE_LABELS.DUE },
  UPCOMING: { tone: 'n' as const, label: STAFF_FORM_STATE_LABELS.UPCOMING },
  COMPLETE: { tone: 'g' as const, label: STAFF_FORM_STATE_LABELS.COMPLETE },
};
