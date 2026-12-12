/** API paths for the care form builder. */
export const CARE_FORM_ENDPOINTS = {
  forms: '/care/forms',
  form: (id: string) => `/care/forms/${id}`,
  publish: (id: string) => `/care/forms/${id}/publish`,
  history: (id: string) => `/care/forms/${id}/history`,
  customise: (id: string) => `/care/forms/${id}/customise`,
  hide: (id: string) => `/care/forms/${id}/hide`,
  show: (id: string) => `/care/forms/${id}/show`,
  defaults: '/care/forms/defaults',
  assignments: '/care/form-assignments',
  assignment: (id: string) => `/care/form-assignments/${id}`,
  assignmentHistory: (id: string) => `/care/form-assignments/${id}/history`,
  categories: '/care/forms/categories',
  category: (id: string) => `/care/forms/categories/${id}`,
} as const;
