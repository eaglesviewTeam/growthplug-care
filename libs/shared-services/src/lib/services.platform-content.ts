import type { AnnouncementView, SaveAnnouncementInput, SaveSupportResourceInput, SupportResourceView, WhatsNewView } from '@growthplug-care/shared-types';
import type { ApiClient } from './api-client.types';
import { PLATFORM_CONTENT_ENDPOINTS as E } from './api-endpoints.platform-content';

/** Typed calls for What's new and the Support page. The admin calls only work for a platform admin's token. */
export function createPlatformContentServices(api: ApiClient) {
  return {
    whatsNew: () => api.get<WhatsNewView>(E.whatsNew),
    markWhatsNewSeen: () => api.post<void>(E.whatsNewSeen),
    supportResources: () => api.get<SupportResourceView[]>(E.supportResources),
    admin: {
      announcements: () => api.get<AnnouncementView[]>(E.adminAnnouncements),
      createAnnouncement: (input: SaveAnnouncementInput) => api.post<AnnouncementView>(E.adminAnnouncements, input),
      updateAnnouncement: (id: string, input: SaveAnnouncementInput) => api.put<AnnouncementView>(E.adminAnnouncement(id), input),
      removeAnnouncement: (id: string) => api.delete(E.adminAnnouncement(id)),
      supportResources: () => api.get<SupportResourceView[]>(E.adminSupportResources),
      createSupportResource: (input: SaveSupportResourceInput) => api.post<SupportResourceView>(E.adminSupportResources, input),
      updateSupportResource: (id: string, input: SaveSupportResourceInput) => api.put<SupportResourceView>(E.adminSupportResource(id), input),
      removeSupportResource: (id: string) => api.delete(E.adminSupportResource(id)),
    },
  };
}
