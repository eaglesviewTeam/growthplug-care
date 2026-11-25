import type { ActivityView, ListQuery, Paginated, SafeguardingAccessEntryView, SafeguardingDetail, SafeguardingRaised, SafeguardingStats, SafeguardingSummary } from '@growthplug-care/shared-types';
import type { ApiClient } from './api-client.types';
import { SAFEGUARDING_ENDPOINTS as E } from './api-endpoints.safeguarding';

type Payload = Record<string, unknown>;

/** Typed calls for safeguarding cases. */
export function createSafeguardingServices(api: ApiClient) {
  return {
    list: (query?: ListQuery) => api.get<Paginated<SafeguardingSummary>>(E.list, query),
    stats: () => api.get<SafeguardingStats>(E.stats),
    get: (id: string) => api.get<SafeguardingDetail>(E.one(id)),
    raise: (data: Payload) => api.post<SafeguardingRaised>(E.list, data),
    update: (id: string, data: Payload) => api.patch<SafeguardingDetail>(E.one(id), data),
    transition: (id: string, data: Payload) => api.post<SafeguardingDetail>(E.transition(id), data),
    assignLead: (id: string, leadId: string) => api.put<SafeguardingDetail>(E.lead(id), { leadId }),
    updateReferral: (id: string, data: Payload) => api.put<SafeguardingDetail>(E.referral(id), data),
    accessHistory: (id: string, query?: ListQuery) => api.get<Paginated<SafeguardingAccessEntryView>>(E.accessHistory(id), query),
    activity: (id: string) => api.get<ActivityView[]>(E.activity(id)),
    comment: (id: string, body: string) => api.post<ActivityView[]>(E.activity(id), { body }),
  };
}
