/** API paths for care approvals. */
export const CARE_APPROVAL_ENDPOINTS = {
  queue: '/care/approvals',
  changeRequests: (planId: string) => `/care/plans/${planId}/change-requests`,
  decideChange: (id: string) => `/care/change-requests/${id}/decide`,
  settings: (careHomeId: string) => `/care/settings/${careHomeId}`,
} as const;
