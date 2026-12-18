import type { LanguageModel } from 'ai';
import type * as z from 'zod';

export type AiModelName = 'default' | 'fast';

/** The models the module offers by name. The fast one falls back to the default one when it fails. */
export type GeminiModels = Record<AiModelName, LanguageModel>;

/** A file the model reads itself, such as a PDF report. */
export interface AiFileInput {
  data: Buffer;
  mediaType: string;
}

interface AiRequestBase {
  /** Names the call in the log. */
  label: string;
  instructions: string;
  prompt: string;
  /** The fast model by default: it is enough for sorting and short drafts. */
  model?: AiModelName;
  maxOutputTokens?: number;
  /** Files sent with the prompt. */
  files?: AiFileInput[];
}

export interface AiObjectRequest<Schema extends z.ZodType> extends AiRequestBase {
  schema: Schema;
}

export type AiTextRequest = AiRequestBase;

export interface AiResult<Value> {
  value: Value;
  /** For example `gemini:gemini-2.5-pro`. */
  provider: string;
}
