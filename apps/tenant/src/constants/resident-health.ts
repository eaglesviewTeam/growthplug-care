import { APPOINTMENT_KIND_LABELS, APPOINTMENT_STATUS_LABELS, CARE_NOTE_CATEGORY_LABELS } from '@growthplug-care/shared-types';
import type { AppointmentStatus } from '@growthplug-care/shared-types';

const options = (labels: Record<string, string>) => Object.entries(labels).map(([value, label]) => ({ value, label }));

export const APPOINTMENT_KIND_OPTIONS = options(APPOINTMENT_KIND_LABELS);
export const CARE_NOTE_CATEGORY_OPTIONS = options(CARE_NOTE_CATEGORY_LABELS);
export const APPOINTMENT_WHEN_OPTIONS = [{ value: 'upcoming', label: 'Coming up' }, { value: 'past', label: 'Past' }];
export const APPOINTMENT_STATUS_TONES: Record<AppointmentStatus, { tone: 'g' | 'a' | 'r' | 'b' | 'n'; label: string }> = {
  SCHEDULED: { tone: 'b', label: APPOINTMENT_STATUS_LABELS.SCHEDULED },
  DONE: { tone: 'g', label: APPOINTMENT_STATUS_LABELS.DONE },
  CANCELLED: { tone: 'n', label: APPOINTMENT_STATUS_LABELS.CANCELLED },
};
