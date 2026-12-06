import type { CareHandoverView, ListQuery, Paginated, RotaShiftView, RotaShiftsSaved, RotaStaffOption } from '@growthplug-care/shared-types';
import type { ApiClient } from './api-client.types';
import { ROTA_ENDPOINTS as E } from './api-endpoints.rota';

type Payload = Record<string, unknown>;

/** Typed calls for the schedule and shift handover. */
export function createRotaServices(api: ApiClient) {
  return {
    staff: (careHomeId: string) => api.get<RotaStaffOption[]>(E.staff, { careHomeId }),
    shifts: (query?: ListQuery) => api.get<Paginated<RotaShiftView>>(E.shifts, query),
    myShifts: (query?: ListQuery) => api.get<Paginated<RotaShiftView>>(E.myShifts, query),
    createShifts: (data: Payload) => api.post<RotaShiftsSaved>(E.shifts, data),
    updateShift: (id: string, data: Payload) => api.patch<RotaShiftView>(E.shift(id), data),
    cancelShift: (id: string) => api.post<RotaShiftView>(E.cancelShift(id)),
    publish: (data: Payload) => api.post<{ published: number }>(E.publish, data),
    handovers: (query?: ListQuery) => api.get<Paginated<CareHandoverView>>(E.handovers, query),
    writeHandover: (data: Payload) => api.post<{ id: string }>(E.handovers, data),
    readHandover: (id: string) => api.post<{ read: true }>(E.readHandover(id)),
  };
}
