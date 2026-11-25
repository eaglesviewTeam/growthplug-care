import type {
  ActivityView,
  CleaningCheckDetail,
  CleaningCheckSummary,
  CleaningScheduleView,
  HousekeepingStats,
  IpcAuditView,
  IpcOutbreakCreated,
  IpcOutbreakDetail,
  IpcOutbreakSummary,
  IpcTrendSeries,
  ListQuery,
  Paginated,
} from '@growthplug-care/shared-types';
import type { ApiClient } from './api-client.types';
import { HOUSEKEEPING_ENDPOINTS as E } from './api-endpoints.housekeeping';

type Payload = Record<string, unknown>;

/** Typed calls for housekeeping and infection prevention and control. */
export function createHousekeepingServices(api: ApiClient) {
  return {
    stats: () => api.get<HousekeepingStats>(E.stats),
    schedules: (query?: ListQuery) => api.get<Paginated<CleaningScheduleView>>(E.schedules, query),
    createSchedule: (data: Payload) => api.post<CleaningScheduleView>(E.schedules, data),
    updateSchedule: (id: string, data: Payload) => api.patch<CleaningScheduleView>(E.schedule(id), data),
    checks: (query?: ListQuery) => api.get<Paginated<CleaningCheckSummary>>(E.checks, query),
    check: (id: string) => api.get<CleaningCheckDetail>(E.check(id)),
    createSpotCheck: (data: Payload) => api.post<CleaningCheckDetail>(E.checks, data),
    completeCheck: (id: string, data: Payload) => api.post<CleaningCheckDetail>(E.completeCheck(id), data),
    verifyCheck: (id: string, comments?: string) => api.post<CleaningCheckDetail>(E.verifyCheck(id), { comments }),
    raiseCheckAction: (id: string, data: Payload = {}) => api.post<{ id: string; reference: string }>(E.checkAction(id), data),
    checkActivity: (id: string) => api.get<ActivityView[]>(E.checkActivity(id)),
    commentOnCheck: (id: string, body: string) => api.post<ActivityView[]>(E.checkActivity(id), { body }),
    outbreaks: (query?: ListQuery) => api.get<Paginated<IpcOutbreakSummary>>(E.outbreaks, query),
    outbreak: (id: string) => api.get<IpcOutbreakDetail>(E.outbreak(id)),
    createOutbreak: (data: Payload) => api.post<IpcOutbreakCreated>(E.outbreaks, data),
    updateOutbreak: (id: string, data: Payload) => api.patch<IpcOutbreakDetail>(E.outbreak(id), data),
    transitionOutbreak: (id: string, data: Payload) => api.post<IpcOutbreakDetail>(E.outbreakTransition(id), data),
    recordAuthorityReport: (id: string, data: Payload) => api.post<IpcOutbreakDetail>(E.outbreakAuthority(id), data),
    outbreakActivity: (id: string) => api.get<ActivityView[]>(E.outbreakActivity(id)),
    commentOnOutbreak: (id: string, body: string) => api.post<ActivityView[]>(E.outbreakActivity(id), { body }),
    ipcAudits: (query?: ListQuery) => api.get<Paginated<IpcAuditView>>(E.ipcAudits, query),
    createIpcAudit: (data: Payload) => api.post<IpcAuditView>(E.ipcAudits, data),
    ipcAuditTrends: (query?: ListQuery) => api.get<IpcTrendSeries[]>(E.ipcAuditTrends, query),
  };
}
