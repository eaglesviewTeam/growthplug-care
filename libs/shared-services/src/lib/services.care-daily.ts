import type { StaffDailyRecord, CareActivityView, CareAssignmentView, CareDailyLogView, CareDay, CarerOption, ListQuery, Paginated } from '@growthplug-care/shared-types';
import type { ApiClient } from './api-client.types';
import { CARE_DAILY_ENDPOINTS as E } from './api-endpoints.care-daily';

type Payload = Record<string, unknown>;

/** Typed calls for assignments and daily care. */
export function createCareDailyServices(api: ApiClient) {
  return {
    myDay: (date?: string) => api.get<CareDay>(E.myDay, date ? { date } : undefined),
    log: (activityId: string, data: Payload) => api.post<CareDay>(E.log(activityId), data),
    dailyRecords: (query: { date: string; careHomeId?: string }) => api.get<StaffDailyRecord[]>(E.dailyRecords, query),
    dailyLog: (query?: ListQuery) => api.get<Paginated<CareDailyLogView>>(E.dailyLog, query),
    activities: (planId: string) => api.get<CareActivityView[]>(E.activities(planId)),
    saveActivity: (planId: string, data: Payload, id?: string) => (id ? api.patch<CareActivityView[]>(E.activity(planId, id), data) : api.post<CareActivityView[]>(E.activities(planId), data)),
    removeActivity: (planId: string, id: string) => api.delete(E.activity(planId, id)),
    assignments: (query?: ListQuery) => api.get<Paginated<CareAssignmentView>>(E.assignments, query),
    assign: (data: Payload) => api.post<{ assigned: number }>(E.assignments, data),
    endAssignment: (id: string) => api.post<{ ended: true }>(E.endAssignment(id)),
    carers: (careHomeId: string) => api.get<CarerOption[]>(E.carers, { careHomeId }),
  };
}
