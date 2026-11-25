import type {
  ActivityView,
  ListQuery,
  MaintenanceScheduleView,
  MaintenanceStats,
  Paginated,
  WorkOrderCreated,
  WorkOrderDetail,
  WorkOrderReportView,
  WorkOrderSummary,
} from '@growthplug-care/shared-types';
import type { ApiClient } from './api-client.types';
import { MAINTENANCE_ENDPOINTS as E } from './api-endpoints.maintenance';

type Payload = Record<string, unknown>;

/** Typed calls for maintenance schedules and work orders. */
export function createMaintenanceServices(api: ApiClient) {
  return {
    stats: () => api.get<MaintenanceStats>(E.stats),
    myReports: () => api.get<WorkOrderReportView[]>(E.myReports),
    schedules: (query?: ListQuery) => api.get<Paginated<MaintenanceScheduleView>>(E.schedules, query),
    createSchedule: (data: Payload) => api.post<MaintenanceScheduleView>(E.schedules, data),
    updateSchedule: (id: string, data: Payload) => api.patch<MaintenanceScheduleView>(E.schedule(id), data),
    deactivateSchedule: (id: string) => api.delete(E.schedule(id)),
    list: (query?: ListQuery) => api.get<Paginated<WorkOrderSummary>>(E.workOrders, query),
    get: (id: string) => api.get<WorkOrderDetail>(E.workOrder(id)),
    create: (data: Payload) => api.post<WorkOrderCreated>(E.workOrders, data),
    update: (id: string, data: Payload) => api.patch<WorkOrderDetail>(E.workOrder(id), data),
    assign: (id: string, assigneeId: string, dueDate?: string) => api.post<WorkOrderDetail>(E.assign(id), { assigneeId, dueDate }),
    start: (id: string) => api.post<WorkOrderDetail>(E.start(id)),
    hold: (id: string, reason: string) => api.post<WorkOrderDetail>(E.hold(id), { reason }),
    complete: (id: string, data: Payload) => api.post<WorkOrderDetail>(E.complete(id), data),
    verify: (id: string, comments?: string) => api.post<WorkOrderDetail>(E.verify(id), { comments }),
    reopen: (id: string, reason: string) => api.post<WorkOrderDetail>(E.reopen(id), { reason }),
    cancel: (id: string, reason: string) => api.post<WorkOrderDetail>(E.cancel(id), { reason }),
    followUp: (id: string, data: Payload) => api.post<WorkOrderDetail>(E.followUp(id), data),
    activity: (id: string) => api.get<ActivityView[]>(E.activity(id)),
    comment: (id: string, body: string) => api.post<ActivityView[]>(E.activity(id), { body }),
  };
}
