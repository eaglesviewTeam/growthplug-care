/** The one SDK call the note helper needs, so tests can pass a fake instead of the network. */
export interface CareNoteMessagesClient {
  beta: {
    messages: {
      create(params: {
        model: string;
        max_tokens: number;
        system: string;
        messages: Array<{ role: 'user'; content: string }>;
        output_config?: { effort: 'low' };
        betas?: string[];
        fallbacks?: 'default';
      }): Promise<{ stop_reason: string | null; content: Array<{ type: string; text?: string }> }>;
    };
  };
}

export const CARE_NOTE_MESSAGES_CLIENT = Symbol('CARE_NOTE_MESSAGES_CLIENT');
export const CARE_NOTE_MODEL = Symbol('CARE_NOTE_MODEL');

export interface MaskedNote {
  text: string;
  /** Placeholder to the original wording. */
  replacements: Map<string, string>;
}
