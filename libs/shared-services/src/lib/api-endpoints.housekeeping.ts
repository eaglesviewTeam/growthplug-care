/** API paths for housekeeping and infection prevention and control. */
export const HOUSEKEEPING_ENDPOINTS = {
  stats: '/housekeeping/stats',
  schedules: '/housekeeping/schedules',
  schedule: (id: string) => `/housekeeping/schedules/${id}`,
  checks: '/housekeeping/checks',
  check: (id: string) => `/housekeeping/checks/${id}`,
  completeCheck: (id: string) => `/housekeeping/checks/${id}/complete`,
  verifyCheck: (id: string) => `/housekeeping/checks/${id}/verify`,
  checkAction: (id: string) => `/housekeeping/checks/${id}/action`,
  checkActivity: (id: string) => `/housekeeping/checks/${id}/activity`,
  outbreaks: '/housekeeping/outbreaks',
  outbreak: (id: string) => `/housekeeping/outbreaks/${id}`,
  outbreakTransition: (id: string) => `/housekeeping/outbreaks/${id}/transition`,
  outbreakAuthority: (id: string) => `/housekeeping/outbreaks/${id}/authority`,
  outbreakActivity: (id: string) => `/housekeeping/outbreaks/${id}/activity`,
  ipcAudits: '/housekeeping/ipc-audits',
  ipcAuditTrends: '/housekeeping/ipc-audits/trends',
} as const;
