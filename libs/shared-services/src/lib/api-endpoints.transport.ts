/** API paths for transport. */
export const TRANSPORT_ENDPOINTS = {
  drivers: '/transport/drivers',
  vehicles: '/transport/vehicles',
  vehicle: (id: string) => `/transport/vehicles/${id}`,
  inspections: (id: string) => `/transport/vehicles/${id}/inspections`,
  bookings: '/transport/bookings',
  booking: (id: string) => `/transport/bookings/${id}`,
  confirm: (id: string) => `/transport/bookings/${id}/confirm`,
  start: (id: string) => `/transport/bookings/${id}/start`,
  complete: (id: string) => `/transport/bookings/${id}/complete`,
  cancel: (id: string) => `/transport/bookings/${id}/cancel`,
  activity: (id: string) => `/transport/bookings/${id}/activity`,
} as const;
