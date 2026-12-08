import type { AttendanceCorrectionView, AttendanceView, ClockState, ListQuery, Paginated } from '@growthplug-care/shared-types';
import type { ApiClient } from './api-client.types';
import { ATTENDANCE_ENDPOINTS as E } from './api-endpoints.attendance';

type Payload = Record<string, unknown>;

/** Typed calls for clocking and attendance. */
export function createAttendanceServices(api: ApiClient) {
  return {
    me: () => api.get<ClockState>(E.me),
    clockIn: (shiftId: string, data: Payload) => api.post<AttendanceView>(E.clockIn(shiftId), data),
    clockOut: (shiftId: string, data: Payload) => api.post<AttendanceView>(E.clockOut(shiftId), data),
    startBreak: (shiftId: string) => api.post<AttendanceView>(E.startBreak(shiftId)),
    endBreak: (shiftId: string) => api.post<AttendanceView>(E.endBreak(shiftId)),
    requestCorrection: (shiftId: string, data: Payload) => api.post<AttendanceCorrectionView>(E.corrections(shiftId), data),
    manualEntry: (shiftId: string, data: Payload) => api.post<AttendanceCorrectionView>(E.manualEntry(shiftId), data),
    register: (query: ListQuery) => api.get<Paginated<AttendanceView>>(E.register, query),
    assist: (shiftId: string, action: string) => api.post<AttendanceView>(E.assist(shiftId), { action }),
    check: (shiftId: string) => api.post<AttendanceView>(E.check(shiftId)),
    corrections: (query?: ListQuery) => api.get<Paginated<AttendanceCorrectionView>>(E.allCorrections, query),
    decideCorrection: (id: string, data: Payload) => api.post<AttendanceCorrectionView>(E.decide(id), data),
  };
}
