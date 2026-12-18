/** Names of the models the AI module offers. Calls that name none use the fast one. */
export const AI_MODEL_DEFAULT = 'default';
export const AI_MODEL_FAST = 'fast';

/** Built-in choices, used when neither an administrator nor the environment names a model. */
export const GEMINI_DEFAULT_MODEL = 'gemini-3.5-flash';
export const GEMINI_FAST_MODEL = 'gemini-3.5-flash';

/** A Gemini model name: letters, digits, dots and dashes, starting "gemini-". Anything else is refused before it is saved or sent. */
export const GEMINI_MODEL_NAME = /^gemini-[a-z0-9][a-z0-9.-]{1,60}$/;

/** The saved choice is read at most this often, so a change takes effect within seconds without a database read on every AI call. */
export const AI_SETTINGS_CACHE_MS = 15_000;
export const AI_MODEL_TEST_TIMEOUT_MS = 20_000;

/** One attempt may take this long; a failed attempt is tried again until the attempts run out. */
export const AI_TIMEOUT_MS = 60_000;
export const AI_ATTEMPTS = 3;
export const AI_MAX_OUTPUT_TOKENS = 4096;

/** Shown beside anything the model wrote. */
export const AI_REVIEW_NOTICE = 'AI can be wrong. Check every figure against the linked records before you use this.';
