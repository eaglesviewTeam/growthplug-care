/** API paths for the medication record. */
export const CARE_MEDICATION_ENDPOINTS = {
  due: '/care/medication/due',
  alerts: '/care/medication/alerts',
  witnesses: '/care/medication/witnesses',
  schedules: '/care/medication/schedules',
  doses: '/care/medication/doses',
  correct: (id: string) => `/care/medication/doses/${id}/correct`,
  gpReviews: (residentId: string) => `/care/medication/residents/${residentId}/gp-reviews`,
  stock: '/care/medication/stock',
  stockItem: (id: string) => `/care/medication/stock/${id}`,
  stockMove: (id: string) => `/care/medication/stock/${id}/movements`,
  errors: '/care/medication/errors',
  reviewError: (id: string) => `/care/medication/errors/${id}/review`,
  gpReviewOverview: '/care/medication/gp-reviews',
  chart: (residentId: string) => `/care/medication/residents/${residentId}/chart`,
} as const;
