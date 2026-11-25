/** API paths for maintenance schedules and work orders. */
export const MAINTENANCE_ENDPOINTS = {
  stats: '/maintenance/stats',
  myReports: '/maintenance/my-reports',
  schedules: '/maintenance/schedules',
  schedule: (id: string) => `/maintenance/schedules/${id}`,
  workOrders: '/maintenance/work-orders',
  workOrder: (id: string) => `/maintenance/work-orders/${id}`,
  assign: (id: string) => `/maintenance/work-orders/${id}/assign`,
  start: (id: string) => `/maintenance/work-orders/${id}/start`,
  hold: (id: string) => `/maintenance/work-orders/${id}/hold`,
  complete: (id: string) => `/maintenance/work-orders/${id}/complete`,
  verify: (id: string) => `/maintenance/work-orders/${id}/verify`,
  reopen: (id: string) => `/maintenance/work-orders/${id}/reopen`,
  cancel: (id: string) => `/maintenance/work-orders/${id}/cancel`,
  followUp: (id: string) => `/maintenance/work-orders/${id}/follow-ups`,
  activity: (id: string) => `/maintenance/work-orders/${id}/activity`,
} as const;
