import type { AiModelSource } from '@growthplug-care/shared-types';

/** Where the models in use came from, in words. */
export const AI_MODEL_SOURCE_LABELS: Record<AiModelSource, string> = {
  saved: 'a choice saved on this page',
  environment: 'the server’s settings (GEMINI_MODEL and GEMINI_FAST_MODEL)',
  builtin: 'the built-in defaults',
};
