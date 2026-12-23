/** What's new and the Support page. Reading is for organisation users; the admin paths are for platform administrators. */
export const PLATFORM_CONTENT_ENDPOINTS = {
  whatsNew: '/whats-new',
  whatsNewSeen: '/whats-new/seen',
  supportResources: '/support-resources',
  adminAnnouncements: '/admin/announcements',
  adminAnnouncement: (id: string) => `/admin/announcements/${id}`,
  adminSupportResources: '/admin/support-resources',
  adminSupportResource: (id: string) => `/admin/support-resources/${id}`,
};
