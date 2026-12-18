/** API paths for business continuity. */
export const CONTINUITY_ENDPOINTS = {
  overview: '/continuity/overview',
  emergency: '/continuity/emergency',
  plans: '/continuity/plans',
  plan: (id: string) => `/continuity/plans/${id}`,
  planContacts: (id: string) => `/continuity/plans/${id}/contacts`,
  planApprove: (id: string) => `/continuity/plans/${id}/approve`,
  planNewVersion: (id: string) => `/continuity/plans/${id}/new-version`,
  planArchive: (id: string) => `/continuity/plans/${id}/archive`,
  planExercise: (id: string) => `/continuity/plans/${id}/exercise`,
  planActivity: (id: string) => `/continuity/plans/${id}/activity`,
  checks: '/continuity/checks',
  check: (id: string) => `/continuity/checks/${id}`,
  missedDrills: '/continuity/checks/missed-last-drill',
  checkPeople: (id: string) => `/continuity/checks/${id}/people`,
  checkRecords: (id: string) => `/continuity/checks/${id}/records`,
} as const;
