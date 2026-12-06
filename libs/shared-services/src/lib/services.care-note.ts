import type { CareNoteAssistantStatus, CareNoteSuggestion } from '@growthplug-care/shared-types';
import type { ApiClient } from './api-client.types';
import { CARE_NOTE_ENDPOINTS as E } from './api-endpoints.care-note';

/** Typed calls for help with the wording of care notes. */
export function createCareNoteServices(api: ApiClient) {
  return {
    assistant: () => api.get<CareNoteAssistantStatus>(E.assistant),
    rewrite: (text: string, residentId?: string) => api.post<CareNoteSuggestion>(E.rewrite, { text, ...(residentId ? { residentId } : {}) }),
  };
}
