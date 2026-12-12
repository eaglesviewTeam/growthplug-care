/** API paths for residents. */
export const RESIDENT_ENDPOINTS = {
  list: '/residents',
  one: (id: string) => `/residents/${id}`,
  stats: '/residents/stats',
  occupancy: '/residents/occupancy',
  rooms: '/residents/rooms',
  room: (id: string) => `/residents/rooms/${id}`,
  roomHistory: (id: string) => `/residents/rooms/${id}/history`,
  transition: (id: string) => `/residents/${id}/transition`,
  move: (id: string) => `/residents/${id}/move`,
  contacts: (id: string) => `/residents/${id}/contacts`,
  contact: (id: string, contactId: string) => `/residents/${id}/contacts/${contactId}`,
  entries: (id: string) => `/residents/${id}/entries`,
  accessHistory: (id: string) => `/residents/${id}/access-history`,
  activity: (id: string) => `/residents/${id}/activity`,
} as const;
