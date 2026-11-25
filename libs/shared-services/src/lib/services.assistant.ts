import type { AssistantAnswer, AssistantCapabilities, AssistantHistoryItem, ListQuery, Paginated } from '@growthplug-care/shared-types';
import type { ApiClient } from './api-client.types';
import { ASSISTANT_ENDPOINTS as E } from './api-endpoints.assistant';

/** Typed calls for the AI compliance assistant. */
export function createAssistantServices(api: ApiClient) {
  return {
    ask: (question: string, careHomeId?: string) => api.post<AssistantAnswer>(E.ask, { question, careHomeId }),
    history: (query?: ListQuery) => api.get<Paginated<AssistantHistoryItem>>(E.history, query),
    capabilities: () => api.get<AssistantCapabilities>(E.capabilities),
  };
}
