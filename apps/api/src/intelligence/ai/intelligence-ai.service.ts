import { Inject, Injectable, Logger, Optional } from '@nestjs/common';
import { INTELLIGENCE_MESSAGES_CLIENT, type IntelligenceMessagesClient, type JsonCompletion } from '../interfaces/intelligence.interfaces';
import { extractJson } from '../helpers/json-output.helper';
import { AI_MAX_OUTPUT_TOKENS } from '../constants/intelligence.constants';

export interface JsonRequest<T> {
  system: string;
  user: string;
  /** Returns the value when the model's JSON is acceptable, otherwise null. */
  validate: (raw: unknown) => T | null;
  maxTokens?: number;
}

/**
 * Asks Claude for one JSON object and checks it. It never throws and never reveals provider detail:
 * with no key, a refusal, an error or an answer that fails validation it returns null, and callers
 * use their rule-based answer instead.
 */
@Injectable()
export class IntelligenceAiService {
  private readonly logger = new Logger(IntelligenceAiService.name);

  constructor(
    @Optional() @Inject(INTELLIGENCE_MESSAGES_CLIENT) private readonly client: IntelligenceMessagesClient | null,
    @Optional() @Inject('INTELLIGENCE_MODEL') private readonly model: string | null,
  ) {}

  get enabled(): boolean {
    return !!this.client && !!this.model;
  }

  get label(): string {
    return this.enabled ? `anthropic:${this.model}` : 'rules';
  }

  async completeJson<T>(request: JsonRequest<T>): Promise<JsonCompletion<T> | null> {
    if (!this.client || !this.model) return null;
    try {
      const response = await this.client.messages.create({
        model: this.model,
        max_tokens: request.maxTokens ?? AI_MAX_OUTPUT_TOKENS,
        system: request.system,
        messages: [{ role: 'user', content: request.user }],
      });
      if (response.stop_reason === 'refusal') return null;
      const text = response.content.filter((block) => block.type === 'text').map((block) => block.text ?? '').join('\n');
      const value = request.validate(extractJson(text));
      return value === null ? null : { value, label: `anthropic:${this.model}` };
    } catch (error) {
      this.logger.warn(`AI request failed (${error instanceof Error ? error.constructor.name : 'unknown'}); using the rule-based answer.`);
      return null;
    }
  }
}
