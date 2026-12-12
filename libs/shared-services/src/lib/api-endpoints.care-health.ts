/** API paths for appointments, care notes and contacts. */
export const CARE_HEALTH_ENDPOINTS = {
  appointments: '/care/health/appointments',
  appointment: (id: string) => `/care/health/appointments/${id}`,
  notes: '/care/health/notes',
  contacts: '/care/health/contacts',
} as const;
