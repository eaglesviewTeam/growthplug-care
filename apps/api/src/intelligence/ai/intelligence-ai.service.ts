import { Injectable } from '@nestjs/common';
import { AiCompletionService } from '../../ai/ai-completion.service';
import { AI_MODEL_DEFAULT } from '../../ai/constants/ai.constants';
import type { JsonCompletion } from '../interfaces/intelligence.interfaces';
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
 * Asks Gemini for one JSON object and checks it. It never throws and never reveals provider detail:
 * with no key, an error or an answer that fails validation it returns null, and callers use their rule-based answer instead.
 */
@Injectable()
export class IntelligenceAiService {
  constructor(private readonly completion: AiCompletionService) {}

  get enabled(): boolean {
    return this.completion.enabled;
  }

  get label(): string {
    return this.completion.label;
  }

  async completeJson<T>(request: JsonRequest<T>): Promise<JsonCompletion<T> | null> {
    const answer = await this.completion.text({
      label: 'intelligence-json',
      model: AI_MODEL_DEFAULT,
      instructions: `${request.system}\n\nReply with one JSON object and nothing else.`,
      prompt: request.user,
      maxOutputTokens: request.maxTokens ?? AI_MAX_OUTPUT_TOKENS,
    }, true);
    if (!answer) return null;
    const value = request.validate(extractJson(answer.value));
    return value === null ? null : { value, label: answer.provider };
  }
}
