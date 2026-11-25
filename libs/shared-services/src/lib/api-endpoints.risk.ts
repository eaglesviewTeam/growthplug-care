/** API paths for the risk register. */
export const RISK_ENDPOINTS = {
  list: '/risks',
  one: (id: string) => `/risks/${id}`,
  scoringModel: '/risks/scoring-model',
  recalculate: '/risks/recalculate',
  heatMap: '/risks/heat-map',
  stats: '/risks/stats',
  review: (id: string) => `/risks/${id}/review`,
  status: (id: string) => `/risks/${id}/status`,
  activity: (id: string) => `/risks/${id}/activity`,
} as const;
