import { generateObject, generateText, jsonSchema, stepCountIs, tool, type LanguageModel } from 'ai';
import { Inject, Injectable, Logger, Optional } from '@nestjs/common';
import type * as z from 'zod';
import { AiModelSettingsService } from './ai-model-settings.service';
import { GEMINI_CLIENT } from './ai.tokens';
import { GEMINI_FALLBACK_MODEL, AI_ATTEMPTS, AI_MAX_OUTPUT_TOKENS, AI_MODEL_DEFAULT, AI_MODEL_FAST, AI_REQUEST_BUDGET_MS } from './constants/ai.constants';
import type { AiFileInput, AiModelName, AiObjectRequest, AiResult, AiTextRequest, AiToolRequest, GeminiClient } from './interfaces/ai.interfaces';

/** One user message: the text, with the files beside it when there are any. */
function promptOf(request: { prompt: string; files?: AiFileInput[] }) {
  const files = request.files ?? [];
  const content = files.length
    ? [{ type: 'text' as const, text: request.prompt }, ...files.map((file) => ({ type: 'file' as const, data: file.data, mediaType: file.mediaType }))]
    : request.prompt;
  return { messages: [{ role: 'user' as const, content }] };
}

/**
 * Asks Gemini for text or for one typed object. It never throws and never reveals provider detail: with no key, an
 * error or an answer that does not match the schema it returns null, and callers use their rule-based answer instead.
 * Each model gets a time limit and a few attempts; the fast model then falls back to the default one.
 */
@Injectable()
export class AiCompletionService {
  private readonly logger = new Logger(AiCompletionService.name);

  constructor(
    @Optional() @Inject(GEMINI_CLIENT) private readonly client: GeminiClient | null,
    private readonly settings: AiModelSettingsService,
  ) {}

  get enabled(): boolean {
    return !!this.client;
  }

  get label(): string {
    return this.enabled ? 'gemini' : 'rules';
  }

  object<Schema extends z.ZodType>(request: AiObjectRequest<Schema>): Promise<AiResult<z.output<Schema>> | null> {
    return this.run(request, async (model, signal) => {
      const result = await generateObject({
        model,
        schema: request.schema as z.ZodType,
        instructions: request.instructions,
        ...promptOf(request),
        maxOutputTokens: request.maxOutputTokens ?? AI_MAX_OUTPUT_TOKENS,
        maxRetries: AI_ATTEMPTS - 1,
        abortSignal: signal,
      });
      return result.object as z.output<Schema>;
    });
  }

  text(request: AiTextRequest, jsonOnly = false): Promise<AiResult<string> | null> {
    return this.run(request, async (model, signal) => {
      const result = await generateText({
        model,
        instructions: request.instructions,
        ...promptOf(request),
        maxOutputTokens: request.maxOutputTokens ?? AI_MAX_OUTPUT_TOKENS,
        maxRetries: AI_ATTEMPTS - 1,
        abortSignal: signal,
        ...(jsonOnly ? { providerOptions: { google: { responseMimeType: 'application/json' } } } : {}),
      });
      return result.text;
    });
  }

  /** Answers a question, letting the model ask for records through the given tools instead of receiving a data dump. */
  withTools(request: AiToolRequest): Promise<AiResult<string> | null> {
    return this.run(request, async (model, signal) => {
      const tools = Object.fromEntries(
        request.tools.map((definition) => [
          definition.name,
          tool({
            description: definition.description,
            inputSchema: jsonSchema(definition.inputSchema),
            execute: async (input: unknown) => {
              try {
                return await definition.execute((input ?? {}) as Record<string, unknown>);
              } catch (error) {
                this.logger.warn(`Tool ${definition.name} failed: ${error instanceof Error ? error.constructor.name : 'unknown error'}`);
                return 'That lookup failed. Tell the person you could not retrieve it.';
              }
            },
          }),
        ]),
      );
      const result = await generateText({
        model,
        instructions: request.instructions,
        ...promptOf(request),
        tools,
        stopWhen: stepCountIs(request.maximumSteps),
        maxOutputTokens: request.maxOutputTokens ?? AI_MAX_OUTPUT_TOKENS,
        maxRetries: AI_ATTEMPTS - 1,
        abortSignal: signal,
      });
      return result.text;
    });
  }

  private async run<Value>(request: { label: string; model?: AiModelName }, call: (model: LanguageModel, signal: AbortSignal) => Promise<Value>): Promise<AiResult<Value> | null> {
    if (!this.client) return null;
    // The models are chosen by a platform administrator and can change between calls, so they are looked up each time.
    const names = await this.settings.current();
    const first = request.model ?? AI_MODEL_FAST;
    const order: AiModelName[] = first === AI_MODEL_DEFAULT ? [AI_MODEL_DEFAULT] : [first, AI_MODEL_DEFAULT];
    // One time limit covers every attempt and every model, so the caller always gets an answer before the host cuts the request off.
    const signal = AbortSignal.timeout(AI_REQUEST_BUDGET_MS);
    const tried = new Set<string>();
    // A model that was retired or never existed must not switch every AI feature off, so one known model is the last resort.
    const candidates = [...order.map((name) => names[name]), GEMINI_FALLBACK_MODEL];
    for (const name of candidates) {
      if (signal.aborted || tried.has(name)) continue;
      tried.add(name);
      try {
        const value = await call(this.client.google(name), signal);
        return { value, provider: `gemini:${name}` };
      } catch (error) {
        this.logger.warn(`AI request "${request.label}" failed on ${name} (${error instanceof Error ? `${error.constructor.name}: ${error.message.slice(0, 160)}` : 'unknown'}).`);
      }
    }
    return null;
  }
}
