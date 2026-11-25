/** API paths for incidents. */
export const INCIDENT_ENDPOINTS = {
  list: '/incidents',
  stats: '/incidents/stats',
  one: (id: string) => `/incidents/${id}`,
  categories: '/incidents/categories',
  category: (id: string) => `/incidents/categories/${id}`,
  escalationRules: '/incidents/escalation-rules',
  escalationRule: (id: string) => `/incidents/escalation-rules/${id}`,
  startTriage: (id: string) => `/incidents/${id}/start-triage`,
  completeTriage: (id: string) => `/incidents/${id}/triage`,
  submitInvestigation: (id: string) => `/incidents/${id}/investigation`,
  review: (id: string) => `/incidents/${id}/review`,
  close: (id: string) => `/incidents/${id}/close`,
  activity: (id: string) => `/incidents/${id}/activity`,
} as const;
