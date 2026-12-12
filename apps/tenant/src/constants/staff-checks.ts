import { STAFF_CHECK_STATUS_LABELS, STAFF_CHECK_STATUSES } from '@growthplug-care/shared-types';

export const STAFF_CHECK_TONES = {
  NOT_STARTED: { tone: 'n' as const, label: STAFF_CHECK_STATUS_LABELS.NOT_STARTED },
  REQUESTED: { tone: 'b' as const, label: STAFF_CHECK_STATUS_LABELS.REQUESTED },
  CLEARED: { tone: 'g' as const, label: STAFF_CHECK_STATUS_LABELS.CLEARED },
  ISSUE: { tone: 'r' as const, label: STAFF_CHECK_STATUS_LABELS.ISSUE },
  EXPIRED: { tone: 'a' as const, label: STAFF_CHECK_STATUS_LABELS.EXPIRED },
};

export const STAFF_CHECK_STATUS_OPTIONS = STAFF_CHECK_STATUSES.map((value) => ({ value, label: STAFF_CHECK_STATUS_LABELS[value] }));
