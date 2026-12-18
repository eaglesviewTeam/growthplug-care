/** The setting that holds the model choice. */
export const AI_MODELS_SETTING_KEY = 'ai.models';

/** Model names a platform administrator is offered. Any other Gemini model name can be typed and tested too. */
export const AI_MODEL_SUGGESTIONS = ['gemini-3.5-flash', 'gemini-3.5-flash-lite', 'gemini-2.5-pro', 'gemini-2.5-flash'] as const;

/** Where the models in use came from: a choice saved by an administrator, the server's environment, or the built-in default. */
export type AiModelSource = 'saved' | 'environment' | 'builtin';

export interface AiModelSettingsView {
  /** Used for careful work: reading reports, assessing regulatory change, long answers. */
  defaultModel: string;
  /** Used for quick work, such as sorting and short drafts. It falls back to the default one when it fails. */
  fastModel: string;
  source: AiModelSource;
  /** False when the server has no Gemini key, so every AI feature answers from its rules whatever is chosen here. */
  keyConfigured: boolean;
  suggestions: string[];
  updatedAt: string | null;
  updatedByName: string | null;
}

export interface UpdateAiModelsInput {
  defaultModel: string;
  fastModel: string;
}

export interface AiModelTestInput {
  model: string;
}

export interface AiModelTestResult {
  ok: boolean;
  model: string;
  milliseconds: number;
  /** Plain words for the administrator; never the provider's own error text. */
  message: string;
}
