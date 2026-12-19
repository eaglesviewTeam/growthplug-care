/** Names of the models the AI module offers. Calls that name none use the fast one. */
export const AI_MODEL_DEFAULT = 'default';
export const AI_MODEL_FAST = 'fast';

/** Built-in choices, used when neither an administrator nor the environment names a model. */
/** gemini-3.5-flash stopped answering in production (no reply within a minute); the lite model answers in about a second. */
export const GEMINI_DEFAULT_MODEL = 'gemini-3.5-flash-lite';
export const GEMINI_FAST_MODEL = 'gemini-3.5-flash-lite';

/** A Gemini model name: letters, digits, dots and dashes, starting "gemini-". Anything else is refused before it is saved or sent. */
export const GEMINI_MODEL_NAME = /^gemini-[a-z0-9][a-z0-9.-]{1,60}$/;

/** The saved choice is read at most this often, so a change takes effect within seconds without a database read on every AI call. */
export const AI_SETTINGS_CACHE_MS = 15_000;
export const AI_MODEL_TEST_TIMEOUT_MS = 20_000;

/** The whole AI request, retries included, must end inside this time. Cloud Run cuts a request off at 60 seconds, so this stays under it and the caller gets a clear error instead of a spinner. */
export const AI_REQUEST_BUDGET_MS = 50_000;
export const AI_ATTEMPTS = 2;
export const AI_MAX_OUTPUT_TOKENS = 4096;

/** Shown beside anything the model wrote. */
export const AI_REVIEW_NOTICE = 'AI can be wrong. Check every figure against the linked records before you use this.';

/** The last model tried when the chosen ones fail, so a wrong model name does not switch the AI features off. */
export const GEMINI_FALLBACK_MODEL = 'gemini-2.5-flash';
