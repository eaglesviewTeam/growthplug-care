import type { createGoogleGenerativeAI } from '@ai-sdk/google';
import type { LanguageModel } from 'ai';
import type * as z from 'zod';

export type AiModelName = 'default' | 'fast';

/** The Gemini client built from the key. A model is made from it by name each time one is needed. */
export type GeminiClient = { google: ReturnType<typeof createGoogleGenerativeAI> };

/** The model names in use. The fast one falls back to the default one when it fails. */
export type GeminiModelNames = Record<AiModelName, string>;

/** The models, by role, made from the names in use. */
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

/** One lookup the model may ask for while it writes an answer. The input schema is JSON Schema. */
export interface AiToolDefinition {
  name: string;
  description: string;
  inputSchema: Record<string, unknown>;
  /** Runs the lookup. Whatever it returns is shown to the model; a thrown error is reported to it without detail. */
  execute(input: Record<string, unknown>): Promise<unknown>;
}

export interface AiToolRequest extends AiTextRequest {
  tools: AiToolDefinition[];
  /** How many rounds of lookups the model may take before it has to answer. */
  maximumSteps: number;
}
