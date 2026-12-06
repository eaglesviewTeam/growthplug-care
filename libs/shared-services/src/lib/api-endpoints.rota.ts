/** API paths for the schedule and handover. */
export const ROTA_ENDPOINTS = {
  staff: '/rota/staff',
  myShifts: '/rota/my-shifts',
  shifts: '/rota/shifts',
  shift: (id: string) => `/rota/shifts/${id}`,
  cancelShift: (id: string) => `/rota/shifts/${id}/cancel`,
  publish: '/rota/publish',
  handovers: '/care/handovers',
  readHandover: (id: string) => `/care/handovers/${id}/read`,
} as const;
