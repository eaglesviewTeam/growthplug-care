/** API paths for data migration. */
export const DATA_IMPORT_ENDPOINTS = {
  list: '/imports',
  entities: '/imports/entities',
  template: (entity: string) => `/imports/templates/${entity}`,
  one: (id: string) => `/imports/${id}`,
  mapping: (id: string) => `/imports/${id}/mapping`,
  validate: (id: string) => `/imports/${id}/validate`,
  rows: (id: string) => `/imports/${id}/rows`,
  exceptions: (id: string) => `/imports/${id}/exceptions`,
  stage: (id: string) => `/imports/${id}/stage`,
  approve: (id: string) => `/imports/${id}/approve`,
  reject: (id: string) => `/imports/${id}/reject`,
  runImport: (id: string) => `/imports/${id}/import`,
  signOff: (id: string) => `/imports/${id}/sign-off`,
} as const;
