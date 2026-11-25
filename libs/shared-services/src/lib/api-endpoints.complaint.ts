/** API paths for complaints. */
export const COMPLAINT_ENDPOINTS = {
  list: '/complaints',
  one: (id: string) => `/complaints/${id}`,
  acknowledge: (id: string) => `/complaints/${id}/acknowledge`,
  assign: (id: string) => `/complaints/${id}/assign`,
  investigate: (id: string) => `/complaints/${id}/investigate`,
  respond: (id: string) => `/complaints/${id}/respond`,
  resolve: (id: string) => `/complaints/${id}/resolve`,
  close: (id: string) => `/complaints/${id}/close`,
  reopen: (id: string) => `/complaints/${id}/reopen`,
  communications: (id: string) => `/complaints/${id}/communications`,
  satisfaction: (id: string) => `/complaints/${id}/satisfaction`,
  activity: (id: string) => `/complaints/${id}/activity`,
} as const;
