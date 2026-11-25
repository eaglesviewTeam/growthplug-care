/** API paths for business finance and IT. */
export const BUSINESS_ENDPOINTS = {
  stats: '/business/stats',
  overview: '/business/overview',
  budgets: '/business/budgets',
  budget: (id: string) => `/business/budgets/${id}`,
  refreshBudgets: '/business/budgets/refresh-from-procurement',
  contracts: '/business/contracts',
  contract: (id: string) => `/business/contracts/${id}`,
  terminateContract: (id: string) => `/business/contracts/${id}/terminate`,
  contractActivity: (id: string) => `/business/contracts/${id}/activity`,
  licences: '/business/licences',
  licence: (id: string) => `/business/licences/${id}`,
  itAssets: '/business/it-assets',
} as const;
