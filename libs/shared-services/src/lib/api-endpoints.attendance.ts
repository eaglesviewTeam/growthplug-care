/** API paths for clocking and attendance. */
export const ATTENDANCE_ENDPOINTS = {
  me: '/attendance/me',
  clockIn: (shiftId: string) => `/attendance/shifts/${shiftId}/clock-in`,
  clockOut: (shiftId: string) => `/attendance/shifts/${shiftId}/clock-out`,
  startBreak: (shiftId: string) => `/attendance/shifts/${shiftId}/break/start`,
  endBreak: (shiftId: string) => `/attendance/shifts/${shiftId}/break/end`,
  corrections: (shiftId: string) => `/attendance/shifts/${shiftId}/corrections`,
  manualEntry: (shiftId: string) => `/attendance/shifts/${shiftId}/manual-entry`,
  register: '/attendance/register',
  assist: (shiftId: string) => `/attendance/shifts/${shiftId}/assist`,
  check: (shiftId: string) => `/attendance/shifts/${shiftId}/check`,
  allCorrections: '/attendance/corrections',
  decide: (id: string) => `/attendance/corrections/${id}/decide`,
} as const;
