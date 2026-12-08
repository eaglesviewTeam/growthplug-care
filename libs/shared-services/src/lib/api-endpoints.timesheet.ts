/** API paths for timesheets and payroll. */
export const TIMESHEET_ENDPOINTS = {
  list: '/timesheets',
  mine: '/timesheets/mine',
  generate: '/timesheets/generate',
  submit: (id: string) => `/timesheets/${id}/submit`,
  decide: '/timesheets/decide',
  overtime: (id: string) => `/timesheets/${id}/overtime`,
  reopen: (id: string) => `/timesheets/${id}/reopen`,
  export: '/timesheets/export',
  categories: '/timesheets/overtime-categories',
  homeCategories: (careHomeId: string) => `/timesheets/homes/${careHomeId}/overtime-categories`,
  category: (careHomeId: string, id: string) => `/timesheets/homes/${careHomeId}/overtime-categories/${id}`,
  contracts: '/timesheets/contracts',
  contract: (careHomeId: string, userId: string) => `/timesheets/homes/${careHomeId}/contracts/${userId}`,
} as const;
