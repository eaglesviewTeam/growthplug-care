import { MEDICATION_ERROR_KIND_LABELS, MEDICATION_ERROR_SEVERITY_LABELS, MEDICATION_ERROR_STATUS_LABELS, STOCK_MOVEMENT_KINDS, STOCK_MOVEMENT_LABELS } from '@growthplug-care/shared-types';
import type { MedicationErrorSeverity, MedicationErrorStatus } from '@growthplug-care/shared-types';

const options = (labels: Record<string, string>) => Object.entries(labels).map(([value, label]) => ({ value, label }));

export const MEDICATION_ERROR_KIND_OPTIONS = options(MEDICATION_ERROR_KIND_LABELS);
export const MEDICATION_ERROR_SEVERITY_OPTIONS = options(MEDICATION_ERROR_SEVERITY_LABELS);
export const STOCK_MOVEMENT_OPTIONS = STOCK_MOVEMENT_KINDS.map((value) => ({ value, label: STOCK_MOVEMENT_LABELS[value] }));

type Tone = 'g' | 'a' | 'r' | 'b' | 'n';
export const MEDICATION_ERROR_SEVERITY_TONES: Record<MedicationErrorSeverity, { tone: Tone; label: string }> = {
  NO_HARM: { tone: 'n', label: MEDICATION_ERROR_SEVERITY_LABELS.NO_HARM },
  LOW: { tone: 'b', label: MEDICATION_ERROR_SEVERITY_LABELS.LOW },
  MODERATE: { tone: 'a', label: MEDICATION_ERROR_SEVERITY_LABELS.MODERATE },
  SEVERE: { tone: 'r', label: MEDICATION_ERROR_SEVERITY_LABELS.SEVERE },
};
export const MEDICATION_ERROR_STATUS_TONES: Record<MedicationErrorStatus, { tone: Tone; label: string }> = {
  OPEN: { tone: 'a', label: MEDICATION_ERROR_STATUS_LABELS.OPEN },
  REVIEWED: { tone: 'g', label: MEDICATION_ERROR_STATUS_LABELS.REVIEWED },
};

/** Words for the "last reviewed" column when a resident has never had a GP review recorded. */
export const NO_GP_REVIEW_TEXT = 'Never recorded';
