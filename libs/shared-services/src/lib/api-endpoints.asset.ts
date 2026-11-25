/** API paths for assets and premises. */
export const ASSET_ENDPOINTS = {
  list: '/assets',
  stats: '/assets/stats',
  export: '/assets/export',
  one: (id: string) => `/assets/${id}`,
  status: (id: string) => `/assets/${id}/status`,
  activity: (id: string) => `/assets/${id}/activity`,
} as const;
