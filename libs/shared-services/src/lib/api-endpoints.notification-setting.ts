/** API paths for notification settings and escalation rules. */
export const NOTIFICATION_SETTING_ENDPOINTS = {
  preferences: '/notification-settings/preferences',
  escalationRules: '/notification-settings/escalation-rules',
  escalationRule: (id: string) => `/notification-settings/escalation-rules/${id}`,
} as const;
