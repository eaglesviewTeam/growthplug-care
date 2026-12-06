import type { CareApprovalItem, CareChangeRequestView, CareHomeCareSettings, ListQuery, Paginated } from '@growthplug-care/shared-types';
import type { ApiClient } from './api-client.types';
import { CARE_APPROVAL_ENDPOINTS as E } from './api-endpoints.care-approval';

type Payload = Record<string, unknown>;

/** Typed calls for care approvals. */
export function createCareApprovalServices(api: ApiClient) {
  return {
    queue: (query: ListQuery) => api.get<Paginated<CareApprovalItem>>(E.queue, query),
    changeRequests: (planId: string) => api.get<CareChangeRequestView[]>(E.changeRequests(planId)),
    requestChange: (planId: string, description: string) => api.post<CareChangeRequestView[]>(E.changeRequests(planId), { description }),
    decideChange: (id: string, data: Payload) => api.post<CareChangeRequestView[]>(E.decideChange(id), data),
    settings: (careHomeId: string) => api.get<CareHomeCareSettings>(E.settings(careHomeId)),
    saveSettings: (careHomeId: string, allowCarePlanSelfApproval: boolean) => api.put<CareHomeCareSettings>(E.settings(careHomeId), { allowCarePlanSelfApproval }),
  };
}
