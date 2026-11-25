import { TRANSPORT_BOOKING_STATUSES, TRANSPORT_BOOKING_STATUS_LABELS, VEHICLE_STATUSES, VEHICLE_STATUS_LABELS, VEHICLE_TYPES } from '@growthplug-care/shared-types';

type Tone = 'g' | 'a' | 'r' | 'b' | 'n';

/** Words as well as colour, so the state is clear without seeing the colour. */
export const COMPLIANCE_TONES: Record<string, { tone: Tone; label: string }> = {
  COMPLIANT: { tone: 'g', label: 'In date' },
  DUE_SOON: { tone: 'a', label: 'Due soon' },
  EXPIRED: { tone: 'r', label: 'Expired' },
  NOT_RECORDED: { tone: 'n', label: 'No date recorded' },
};

export const ROADWORTHINESS_TONES: Record<string, { tone: Tone; label: string }> = {
  COMPLIANT: { tone: 'g', label: 'Fit to drive' },
  DUE_SOON: { tone: 'a', label: 'Papers due soon' },
  EXPIRED: { tone: 'r', label: 'Must not be driven' },
  NOT_RECORDED: { tone: 'n', label: 'Papers not recorded' },
};

export const VEHICLE_STATUS_TONES: Record<string, { tone: Tone; label: string }> = {
  IN_SERVICE: { tone: 'g', label: 'In service' },
  OFF_ROAD: { tone: 'r', label: 'Off the road' },
  SOLD: { tone: 'n', label: 'Sold or retired' },
};

export const BOOKING_STATUS_TONES: Record<string, { tone: Tone; label: string }> = {
  REQUESTED: { tone: 'a', label: 'Waiting to be confirmed' },
  CONFIRMED: { tone: 'b', label: 'Confirmed' },
  IN_PROGRESS: { tone: 'b', label: 'On the road' },
  COMPLETED: { tone: 'g', label: 'Completed' },
  CANCELLED: { tone: 'n', label: 'Cancelled' },
};

export const BOOKING_STATUS_OPTIONS = TRANSPORT_BOOKING_STATUSES.map((value) => ({ value, label: TRANSPORT_BOOKING_STATUS_LABELS[value] }));
export const VEHICLE_STATUS_OPTIONS = VEHICLE_STATUSES.map((value) => ({ value, label: VEHICLE_STATUS_LABELS[value] }));
export const VEHICLE_TYPE_OPTIONS = VEHICLE_TYPES.map((value) => ({ value, label: value }));

export const ROADWORTHINESS_OPTIONS = [
  { value: 'EXPIRED', label: 'MOT, tax or insurance expired' },
  { value: 'DUE_SOON', label: 'Papers due in 30 days' },
  { value: 'NOT_RECORDED', label: 'Some dates missing' },
];

export const VEHICLE_DATE_FIELDS = [
  { key: 'motDue', label: 'MOT due' },
  { key: 'taxDue', label: 'Road tax due' },
  { key: 'insuranceExpiry', label: 'Insurance ends' },
  { key: 'serviceDue', label: 'Next service due' },
] as const;
