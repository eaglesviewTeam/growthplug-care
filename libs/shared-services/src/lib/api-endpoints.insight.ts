/** API paths for insights. */
export const INSIGHT_ENDPOINTS = {
  list: '/insights',
  stats: '/insights/stats',
  benchmarks: '/insights/benchmarks',
  refreshBenchmarks: '/insights/benchmarks/refresh',
  portfolio: '/insights/portfolio',
  generate: '/insights/generate',
  one: (id: string) => `/insights/${id}`,
  acknowledge: (id: string) => `/insights/${id}/acknowledge`,
  dismiss: (id: string) => `/insights/${id}/dismiss`,
  convertToAction: (id: string) => `/insights/${id}/convert-to-action`,
  acceptRisk: (id: string) => `/insights/${id}/accept-risk`,
  activity: (id: string) => `/insights/${id}/activity`,
} as const;
