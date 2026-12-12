import type { AppointmentView, CareNoteView, ContactOverviewRow } from '@growthplug-care/shared-types';
import type { ApiClient } from './api-client.types';
import { CARE_HEALTH_ENDPOINTS as E } from './api-endpoints.care-health';

type Payload = Record<string, unknown>;

/** Typed calls for the Health and wellbeing section. */
export function createCareHealthServices(api: ApiClient) {
  return {
    appointments: (query?: { careHomeId?: string; residentId?: string; when?: string }) => api.get<AppointmentView[]>(E.appointments, query),
    addAppointment: (body: Payload) => api.post<AppointmentView>(E.appointments, body),
    updateAppointment: (id: string, body: Payload) => api.patch<AppointmentView>(E.appointment(id), body),
    notes: (query?: { careHomeId?: string; residentId?: string; category?: string }) => api.get<CareNoteView[]>(E.notes, query),
    addNote: (body: Payload) => api.post<CareNoteView>(E.notes, body),
    contacts: (query?: { careHomeId?: string; search?: string }) => api.get<ContactOverviewRow[]>(E.contacts, query),
  };
}
