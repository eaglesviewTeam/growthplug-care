/** API paths for catering. */
export const CATERING_ENDPOINTS = {
  stats: '/catering/stats',
  schedule: '/catering/schedule',
  dietary: '/catering/dietary',
  dietaryProfile: (residentId: string) => `/catering/dietary/${residentId}`,
  kitchenChecks: '/catering/kitchen-checks',
  menus: '/catering/menus',
  menu: (id: string) => `/catering/menus/${id}`,
  menuItems: (id: string) => `/catering/menus/${id}/items`,
  publishMenu: (id: string) => `/catering/menus/${id}/publish`,
  archiveMenu: (id: string) => `/catering/menus/${id}/archive`,
  menuConflicts: (id: string) => `/catering/menus/${id}/conflicts`,
} as const;
