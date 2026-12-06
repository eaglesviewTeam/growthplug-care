import type { ListQuery, OvertimeCategoryView, Paginated, PayrollExport, StaffContractView, TimesheetDecisionResult, TimesheetView } from '@growthplug-care/shared-types';
import type { ApiClient } from './api-client.types';
import { TIMESHEET_ENDPOINTS as E } from './api-endpoints.timesheet';

type Payload = Record<string, unknown>;

/** Typed calls for timesheets and payroll. */
export function createTimesheetServices(api: ApiClient) {
  return {
    list: (query?: ListQuery) => api.get<Paginated<TimesheetView>>(E.list, query),
    mine: (query?: ListQuery) => api.get<Paginated<TimesheetView>>(E.mine, query),
    generate: (data: Payload) => api.post<{ updated: number }>(E.generate, data),
    submit: (id: string, note: string) => api.post<TimesheetView>(E.submit(id), note ? { note } : {}),
    decide: (data: Payload) => api.post<TimesheetDecisionResult>(E.decide, data),
    overtime: (id: string, data: Payload) => api.post<TimesheetView>(E.overtime(id), data),
    reopen: (id: string, reason: string) => api.post<TimesheetView>(E.reopen(id), { reason }),
    exportPayroll: (data: Payload) => api.post<PayrollExport>(E.export, data),
    categories: (careHomeId: string) => api.get<OvertimeCategoryView[]>(E.categories, { careHomeId }),
    saveCategory: (careHomeId: string, data: Payload, id?: string) => (id ? api.patch<OvertimeCategoryView[]>(E.category(careHomeId, id), data) : api.post<OvertimeCategoryView[]>(E.homeCategories(careHomeId), data)),
    contracts: (careHomeId: string) => api.get<StaffContractView[]>(E.contracts, { careHomeId }),
    saveContract: (careHomeId: string, userId: string, data: Payload) => api.put<StaffContractView[]>(E.contract(careHomeId, userId), data),
  };
}
