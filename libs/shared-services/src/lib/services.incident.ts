import type {
  ActivityView,
  IncidentCategoryView,
  IncidentCreated,
  IncidentDetail,
  IncidentEscalationRuleView,
  IncidentStats,
  IncidentSummary,
  ListQuery,
  Paginated,
} from '@growthplug-care/shared-types';
import type { ApiClient } from './api-client.types';
import { INCIDENT_ENDPOINTS as E } from './api-endpoints.incident';

type Payload = Record<string, unknown>;

/** Typed calls for incidents. */
export function createIncidentServices(api: ApiClient) {
  return {
    list: (query?: ListQuery) => api.get<Paginated<IncidentSummary>>(E.list, query),
    stats: () => api.get<IncidentStats>(E.stats),
    get: (id: string) => api.get<IncidentDetail>(E.one(id)),
    report: (data: Payload) => api.post<IncidentCreated>(E.list, data),
    update: (id: string, data: Payload) => api.patch<IncidentDetail>(E.one(id), data),
    startTriage: (id: string) => api.post<IncidentDetail>(E.startTriage(id)),
    completeTriage: (id: string, data: Payload) => api.post<IncidentDetail>(E.completeTriage(id), data),
    submitInvestigation: (id: string, data: Payload) => api.post<IncidentDetail>(E.submitInvestigation(id), data),
    review: (id: string, data: Payload) => api.post<IncidentDetail>(E.review(id), data),
    close: (id: string, comments: string) => api.post<IncidentDetail>(E.close(id), { comments }),
    activity: (id: string) => api.get<ActivityView[]>(E.activity(id)),
    comment: (id: string, body: string) => api.post<ActivityView[]>(E.activity(id), { body }),
    categories: (includeInactive = false) => api.get<IncidentCategoryView[]>(E.categories, includeInactive ? { includeInactive: 'true' } : undefined),
    createCategory: (data: Payload) => api.post<IncidentCategoryView>(E.categories, data),
    updateCategory: (id: string, data: Payload) => api.patch<IncidentCategoryView>(E.category(id), data),
    deleteCategory: (id: string) => api.delete(E.category(id)),
    escalationRules: () => api.get<IncidentEscalationRuleView[]>(E.escalationRules),
    createEscalationRule: (data: Payload) => api.post<IncidentEscalationRuleView>(E.escalationRules, data),
    updateEscalationRule: (id: string, data: Payload) => api.patch<IncidentEscalationRuleView>(E.escalationRule(id), data),
    deleteEscalationRule: (id: string) => api.delete(E.escalationRule(id)),
  };
}
