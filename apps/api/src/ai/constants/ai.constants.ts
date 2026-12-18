/** Names of the models the AI module offers. Calls that name none use the fast one. */
export const AI_MODEL_DEFAULT = 'default';
export const AI_MODEL_FAST = 'fast';

export const GEMINI_DEFAULT_MODEL = 'gemini-2.5-pro';
export const GEMINI_FAST_MODEL = 'gemini-2.5-flash';

/** One attempt may take this long; a failed attempt is tried again until the attempts run out. */
export const AI_TIMEOUT_MS = 60_000;
export const AI_ATTEMPTS = 3;
export const AI_MAX_OUTPUT_TOKENS = 4096;

/** Shown beside anything the model wrote. */
export const AI_REVIEW_NOTICE = 'AI can be wrong. Check every figure against the linked records before you use this.';
