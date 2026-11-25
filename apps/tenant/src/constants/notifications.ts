import { ESCALATION_TRIGGERS, ESCALATION_TRIGGER_LABELS, NOTIFICATION_CATEGORIES, NOTIFICATION_CATEGORY_INFO } from '@growthplug-care/shared-types';

export const ESCALATION_TRIGGER_OPTIONS = ESCALATION_TRIGGERS.map((value) => ({ value, label: ESCALATION_TRIGGER_LABELS[value] }));

export const ESCALATION_STATUS_FILTER_OPTIONS = [
  { value: '', label: 'All rules' },
  { value: 'ACTIVE', label: 'Switched on' },
  { value: 'INACTIVE', label: 'Switched off' },
];

export const NOTIFICATION_CATEGORY_CHIPS = [
  { value: '', label: 'Everything' },
  ...NOTIFICATION_CATEGORIES.map((value) => ({ value, label: NOTIFICATION_CATEGORY_INFO[value].label })),
];

export const NOTIFICATION_STATUS_FILTER_QUERY = { UNREAD: 'UNREAD' } as const;
