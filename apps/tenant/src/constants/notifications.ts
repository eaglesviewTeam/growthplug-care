import {
  ESCALATION_TRIGGERS,
  ESCALATION_TRIGGER_LABELS,
  NOTIFICATION_CATEGORIES,
  NOTIFICATION_CATEGORY_INFO,
  type NotificationCategory,
} from '@growthplug-care/shared-types';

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

export const NOTIFICATION_FEATURED_FILTERS: Array<{ value: NotificationCategory | ''; label: string }> = [
  { value: '', label: 'Everything' },
  { value: 'assignments', label: 'Work assigned to you' },
  { value: 'approval_requests', label: 'Approval requests' },
];

export const NOTIFICATION_MAIN_TABS: Array<{ value: NotificationCategory | ''; label: string }> = [
  { value: '', label: 'Everything' },
  { value: 'decisions_and_rejections', label: 'Decisions and approvals' },
  { value: 'reminders_and_overdue', label: 'Reminders' },
  { value: 'critical_incidents', label: 'Incidents' },
  { value: 'policies', label: 'Policies' },
];

export const NOTIFICATION_MORE_FILTERS = NOTIFICATION_CATEGORIES
  .filter((value) => !['assignments', 'approval_requests', 'decisions_and_rejections', 'reminders_and_overdue', 'critical_incidents', 'policies'].includes(value))
  .map((value) => ({ value, label: NOTIFICATION_CATEGORY_INFO[value].label }));

export const NOTIFICATION_COUNT_FILTERS: Array<NotificationCategory | ''> = ['', ...NOTIFICATION_CATEGORIES];
export const NOTIFICATION_STATUS_FILTER_QUERY = { UNREAD: 'UNREAD' } as const;
