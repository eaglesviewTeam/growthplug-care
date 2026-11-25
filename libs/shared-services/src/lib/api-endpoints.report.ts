/** API paths for reports. */
export const REPORT_ENDPOINTS = {
  list: '/reports',
  one: (key: string) => `/reports/${key}`,
  categories: (key: string) => `/reports/${key}/categories`,
  exportFile: (key: string) => `/reports/${key}/export`,
} as const;
