/** API paths for intelligence and automation. */
export const INTELLIGENCE_ENDPOINTS = {
  stats: '/intelligence/stats',
  capabilities: '/intelligence/capabilities',
  draft: '/ai/draft',
  evidence: {
    list: '/intelligence/evidence',
    classify: (evidenceId: string) => `/intelligence/evidence/classify/${evidenceId}`,
    accept: (id: string) => `/intelligence/evidence/${id}/accept`,
    reject: (id: string) => `/intelligence/evidence/${id}/reject`,
  },
  regulatory: {
    list: '/intelligence/regulatory',
    import: '/intelligence/regulatory/import',
    one: (id: string) => `/intelligence/regulatory/${id}`,
    analyse: (id: string) => `/intelligence/regulatory/${id}/analyse`,
    status: (id: string) => `/intelligence/regulatory/${id}/status`,
    tasks: (id: string) => `/intelligence/regulatory/${id}/tasks`,
    actions: (id: string) => `/intelligence/regulatory/${id}/actions`,
  },
  plans: {
    list: '/intelligence/plans',
    generate: '/intelligence/plans/generate',
    one: (id: string) => `/intelligence/plans/${id}`,
    approve: (id: string) => `/intelligence/plans/${id}/approve`,
    start: (id: string) => `/intelligence/plans/${id}/start`,
    complete: (id: string) => `/intelligence/plans/${id}/complete`,
    cancel: (id: string) => `/intelligence/plans/${id}/cancel`,
    createActions: (id: string) => `/intelligence/plans/${id}/create-actions`,
  },
  reports: {
    catalogue: '/intelligence/reports',
    draft: '/intelligence/reports/draft',
    pdf: '/intelligence/reports/pdf',
  },
} as const;
