import type { AttachmentsView, AuditTrailEntry, LinkedUrlView } from '@growthplug-care/shared-types';
import type { ApiClient } from './api-client.types';
import { ATTACHMENT_ENDPOINTS as E } from './api-endpoints.follow-up';

interface Target {
  entityType: string;
  entityId: string;
}

/** Typed calls for the files, links and change trail every compliance record shares. */
export function createFollowUpServices(api: ApiClient) {
  return {
    attachments: (target: Target) => api.get<AttachmentsView>(E.list, target),
    linkFiles: (target: Target, evidenceIds: string[]) => api.post<void>(E.link, { ...target, evidenceIds }),
    unlinkFile: (target: Target, evidenceId: string) => api.post<void>(E.unlink, { ...target, evidenceId }),
    addUrl: (target: Target, title: string, url: string) => api.post<LinkedUrlView>(E.urls, { ...target, title, url }),
    removeUrl: (id: string) => api.delete(E.url(id)),
    trail: (target: Target) => api.get<AuditTrailEntry[]>(E.trail, target),
  };
}
