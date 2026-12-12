import { DOSE_OUTCOME_LABELS, DOSE_REASON_LABELS, DOSE_REASONS } from '@growthplug-care/shared-types';
import type { DoseStatus } from '@growthplug-care/shared-types';

type Tone = 'g' | 'a' | 'r' | 'b' | 'n';

export const DOSE_STATUS_TONES: Record<DoseStatus, { tone: Tone; label: string }> = {
  UPCOMING: { tone: 'n', label: 'Not yet due' },
  DUE: { tone: 'b', label: 'Due now' },
  LATE: { tone: 'a', label: 'Late' },
  MISSED: { tone: 'r', label: 'Missed' },
  GIVEN: { tone: 'g', label: 'Given' },
  REFUSED: { tone: 'a', label: 'Refused' },
  NOT_GIVEN: { tone: 'a', label: 'Not given' },
};

export const DOSE_OUTCOME_OPTIONS = (['GIVEN', 'REFUSED', 'NOT_GIVEN'] as const).map((value) => ({ value, label: DOSE_OUTCOME_LABELS[value] }));
export const DOSE_REASON_OPTIONS = DOSE_REASONS.map((value) => ({ value, label: DOSE_REASON_LABELS[value] }));

/** How many days the chart shows at once. */
export const CHART_DAYS = 7;

export const MEDICATION_DISCLAIMER = 'Record only what you saw happen. A record cannot be changed; a manager can add a correction.';

/** Words in a medicine's route that mark it as a topical, such as a cream or a patch. */
export const TOPICAL_ROUTE_WORDS = ['topical', 'cream', 'ointment', 'gel', 'patch', 'drops', 'skin', 'lotion', 'spray'];
