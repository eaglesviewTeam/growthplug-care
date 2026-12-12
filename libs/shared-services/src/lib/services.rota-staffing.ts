import type { AbsenceView, AvailabilityView, CoverCandidate, ListQuery, Paginated, RotaFlag, RotaOverview, RotaSettingsView, RotaShiftView, RotaStaffOption, ShiftRequestView, ShiftTemplateView, StaffingRequirements } from '@growthplug-care/shared-types';
import type { ApiClient } from './api-client.types';
import { ROTA_STAFFING_ENDPOINTS as E } from './api-endpoints.rota-staffing';

type Payload = Record<string, unknown>;
type Range = { careHomeId: string; from: string; to: string };

/** Typed calls for staffing: setup, gaps, absence and requests. */
export function createRotaStaffingServices(api: ApiClient) {
  return {
    overview: (range: Partial<Range> & { from: string; to: string }) => api.get<RotaOverview>(E.overview, range),
    settings: (careHomeId: string) => api.get<RotaSettingsView>(E.settings, { careHomeId }),
    saveSettings: (careHomeId: string, data: Payload) => api.put<RotaSettingsView>(E.saveSettings(careHomeId), data),
    templates: (careHomeId: string) => api.get<ShiftTemplateView[]>(E.templates, { careHomeId }),
    addStandardTemplates: (careHomeId: string) => api.post<ShiftTemplateView[]>(E.standardTemplates(careHomeId)),
    saveTemplate: (careHomeId: string, data: Payload, id?: string) => (id ? api.patch<ShiftTemplateView[]>(E.template(careHomeId, id), data) : api.post<ShiftTemplateView[]>(E.homeTemplates(careHomeId), data)),
    removeTemplate: (careHomeId: string, id: string) => api.delete(E.template(careHomeId, id)),
    requirements: (careHomeId: string) => api.get<StaffingRequirements>(E.requirements, { careHomeId }),
    saveRequirement: (careHomeId: string, data: Payload, id?: string) => (id ? api.patch<StaffingRequirements>(E.requirement(careHomeId, id), data) : api.post<StaffingRequirements>(E.homeRequirements(careHomeId), data)),
    removeRequirement: (careHomeId: string, id: string) => api.delete(E.requirement(careHomeId, id)),
    flags: (range: Range) => api.get<RotaFlag[]>(E.flags, range),
    cover: (shiftId: string) => api.get<CoverCandidate[]>(E.cover(shiftId)),
    assign: (shiftId: string, userId: string) => api.post<RotaShiftView>(E.assign(shiftId), { userId }),
    absences: (query?: ListQuery) => api.get<Paginated<AbsenceView>>(E.absences, query),
    myAbsences: (query?: ListQuery) => api.get<Paginated<AbsenceView>>(E.myAbsences, query),
    addAbsence: (data: Payload) => api.post<AbsenceView>(E.absences, data),
    decideAbsence: (id: string, data: Payload) => api.post<AbsenceView>(E.decideAbsence(id), data),
    cancelAbsence: (id: string) => api.post<AbsenceView>(E.cancelAbsence(id)),
    availability: (range: Range) => api.get<AvailabilityView[]>(E.availability, range),
    myAvailability: (range: Range) => api.get<AvailabilityView[]>(E.myAvailability, range),
    setAvailability: (data: Payload) => api.put<{ saved: true }>(E.availability, data),
    colleagues: (careHomeId: string) => api.get<RotaStaffOption[]>(E.colleagues, { careHomeId }),
    openShifts: () => api.get<RotaShiftView[]>(E.openShifts),
    askAboutShift: (shiftId: string, data: Payload) => api.post<ShiftRequestView>(E.shiftRequest(shiftId), data),
    requests: (query?: ListQuery) => api.get<Paginated<ShiftRequestView>>(E.requests, query),
    myRequests: (query?: ListQuery) => api.get<Paginated<ShiftRequestView>>(E.myRequests, query),
    decideRequest: (id: string, data: Payload) => api.post<ShiftRequestView>(E.decideRequest(id), data),
  };
}
