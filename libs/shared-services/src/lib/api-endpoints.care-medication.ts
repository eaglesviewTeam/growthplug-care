/** API paths for the medication record. */
export const CARE_MEDICATION_ENDPOINTS = {
  due: '/care/medication/due',
  alerts: '/care/medication/alerts',
  witnesses: '/care/medication/witnesses',
  schedules: '/care/medication/schedules',
  doses: '/care/medication/doses',
  correct: (id: string) => `/care/medication/doses/${id}/correct`,
  chart: (residentId: string) => `/care/medication/residents/${residentId}/chart`,
} as const;
