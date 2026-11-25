import type { ActivityView, ComplaintCreated, ComplaintDetail, ComplaintSummary, ListQuery, Paginated } from '@growthplug-care/shared-types';
import type { ApiClient } from './api-client.types';
import { COMPLAINT_ENDPOINTS as E } from './api-endpoints.complaint';

type Payload = Record<string, unknown>;

/** Typed calls for complaints. */
export function createComplaintServices(api: ApiClient) {
  return {
    list: (query?: ListQuery) => api.get<Paginated<ComplaintSummary>>(E.list, query),
    get: (id: string) => api.get<ComplaintDetail>(E.one(id)),
    create: (data: Payload) => api.post<ComplaintCreated>(E.list, data),
    update: (id: string, data: Payload) => api.patch<ComplaintDetail>(E.one(id), data),
    acknowledge: (id: string, data: Payload = {}) => api.post<ComplaintDetail>(E.acknowledge(id), data),
    assign: (id: string, handlerId: string) => api.post<ComplaintDetail>(E.assign(id), { handlerId }),
    investigate: (id: string, data: Payload = {}) => api.post<ComplaintDetail>(E.investigate(id), data),
    respond: (id: string, data: Payload) => api.post<ComplaintDetail>(E.respond(id), data),
    resolve: (id: string, data: Payload) => api.post<ComplaintDetail>(E.resolve(id), data),
    close: (id: string, comments?: string) => api.post<ComplaintDetail>(E.close(id), { comments }),
    reopen: (id: string, reason: string) => api.post<ComplaintDetail>(E.reopen(id), { reason }),
    addCommunication: (id: string, data: Payload) => api.post<ComplaintDetail>(E.communications(id), data),
    recordSatisfaction: (id: string, rating: number, comments?: string) => api.post<ComplaintDetail>(E.satisfaction(id), { rating, comments }),
    activity: (id: string) => api.get<ActivityView[]>(E.activity(id)),
    comment: (id: string, body: string) => api.post<ActivityView[]>(E.activity(id), { body }),
  };
}
