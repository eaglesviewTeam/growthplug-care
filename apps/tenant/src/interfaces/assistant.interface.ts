import type { AssistantProviderName, AssistantReference } from '@growthplug-care/shared-types';

export interface AssistantChatMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  references?: AssistantReference[];
  draft?: boolean;
  provider?: AssistantProviderName;
  /** True when the question could not be answered; the text then says why. */
  failed?: boolean;
}
