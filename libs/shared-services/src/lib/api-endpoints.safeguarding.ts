/** API paths for safeguarding cases. */
export const SAFEGUARDING_ENDPOINTS = {
  list: '/safeguarding',
  stats: '/safeguarding/stats',
  one: (id: string) => `/safeguarding/${id}`,
  transition: (id: string) => `/safeguarding/${id}/transition`,
  lead: (id: string) => `/safeguarding/${id}/lead`,
  referral: (id: string) => `/safeguarding/${id}/referral`,
  accessHistory: (id: string) => `/safeguarding/${id}/access-history`,
  activity: (id: string) => `/safeguarding/${id}/activity`,
} as const;
