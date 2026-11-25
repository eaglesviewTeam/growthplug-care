import type { EscalationRuleView, ListQuery, NotificationPreferenceInput, NotificationPreferenceView, Paginated } from '@growthplug-care/shared-types';
import type { ApiClient } from './api-client.types';
import { NOTIFICATION_SETTING_ENDPOINTS as E } from './api-endpoints.notification-setting';

type Payload = Record<string, unknown>;

/** Typed calls for notification preferences and escalation rules. */
export function createNotificationSettingServices(api: ApiClient) {
  return {
    preferences: () => api.get<NotificationPreferenceView[]>(E.preferences),
    savePreferences: (preferences: NotificationPreferenceInput[]) => api.put<NotificationPreferenceView[]>(E.preferences, { preferences }),
    escalationRules: (query?: ListQuery) => api.get<Paginated<EscalationRuleView>>(E.escalationRules, query),
    createEscalationRule: (data: Payload) => api.post<EscalationRuleView>(E.escalationRules, data),
    updateEscalationRule: (id: string, data: Payload) => api.patch<EscalationRuleView>(E.escalationRule(id), data),
    deleteEscalationRule: (id: string) => api.delete(E.escalationRule(id)),
  };
}
