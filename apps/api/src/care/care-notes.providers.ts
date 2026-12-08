import Anthropic from '@anthropic-ai/sdk';
import type { Provider } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { CARE_NOTE_DEFAULT_MODEL, CARE_NOTE_TIMEOUT_MS } from './constants/care-note.constants';
import { CARE_NOTE_MESSAGES_CLIENT, CARE_NOTE_MODEL, type CareNoteMessagesClient } from './interfaces/care-note.interface';

export const CARE_NOTE_PROVIDERS: Provider[] = [
  {
    provide: CARE_NOTE_MESSAGES_CLIENT,
    inject: [ConfigService],
    // Care notes are health data, so a key alone is not enough: someone has to switch this on as well.
    useFactory: (config: ConfigService): CareNoteMessagesClient | null => {
      const apiKey = config.get<string>('ANTHROPIC_API_KEY');
      if (!apiKey || config.get<string>('CARE_NOTES_AI_ENABLED') !== 'true') return null;
      return new Anthropic({ apiKey, timeout: CARE_NOTE_TIMEOUT_MS, maxRetries: 1 }) as unknown as CareNoteMessagesClient;
    },
  },
  { provide: CARE_NOTE_MODEL, inject: [ConfigService], useFactory: (config: ConfigService) => config.get<string>('ANTHROPIC_MODEL') || CARE_NOTE_DEFAULT_MODEL },
];
