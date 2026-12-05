import { CARE_JOURNEY_STEP_STATE_LABELS, CARE_RESPONSE_STATUS_LABELS } from '@growthplug-care/shared-types';

export const STEP_STATE_TONES = {
  DONE: { tone: 'g' as const, label: CARE_JOURNEY_STEP_STATE_LABELS.DONE },
  WAITING: { tone: 'b' as const, label: CARE_JOURNEY_STEP_STATE_LABELS.WAITING },
  IN_PROGRESS: { tone: 'a' as const, label: CARE_JOURNEY_STEP_STATE_LABELS.IN_PROGRESS },
  NOT_STARTED: { tone: 'n' as const, label: CARE_JOURNEY_STEP_STATE_LABELS.NOT_STARTED },
  NOT_NEEDED: { tone: 'n' as const, label: CARE_JOURNEY_STEP_STATE_LABELS.NOT_NEEDED },
};
export const RESPONSE_STATUS_TONES = {
  PENDING: { tone: 'b' as const, label: CARE_RESPONSE_STATUS_LABELS.PENDING },
  APPROVED: { tone: 'g' as const, label: CARE_RESPONSE_STATUS_LABELS.APPROVED },
  REJECTED: { tone: 'r' as const, label: CARE_RESPONSE_STATUS_LABELS.REJECTED },
  SUPERSEDED: { tone: 'n' as const, label: CARE_RESPONSE_STATUS_LABELS.SUPERSEDED },
};
export const EMPTY_DIAGNOSIS = { condition: '', diagnosedOn: '', notes: '' };
export const EMPTY_MEDICATION = { name: '', dose: '', route: '', frequency: '', reason: '', prescriber: '', startDate: '' };
