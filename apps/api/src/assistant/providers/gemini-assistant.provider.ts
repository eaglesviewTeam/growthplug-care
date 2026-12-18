import { AiCompletionService } from '../../ai/ai-completion.service';
import { AI_MODEL_DEFAULT } from '../../ai/constants/ai.constants';
import { ASSISTANT_MAX_OUTPUT_TOKENS, ASSISTANT_NOTICE_INCOMPLETE, MAX_TOOL_ITERATIONS } from '../constants/assistant.constants';
import type { AssistantProvider, AssistantProviderInput, AssistantProviderOutput } from '../interfaces/assistant.interfaces';

/** Answers with Gemini, letting the model ask the tool runner for records instead of receiving a data dump. */
export class GeminiAssistantProvider implements AssistantProvider {
  readonly name = 'gemini' as const;
  readonly label = 'gemini';

  constructor(private readonly ai: AiCompletionService) {}

  async answer({ question, systemPrompt, tools }: AssistantProviderInput): Promise<AssistantProviderOutput> {
    const result = await this.ai.withTools({
      label: 'assistant',
      model: AI_MODEL_DEFAULT,
      instructions: systemPrompt,
      prompt: question,
      maxOutputTokens: ASSISTANT_MAX_OUTPUT_TOKENS,
      maximumSteps: MAX_TOOL_ITERATIONS,
      tools: tools.definitions.map((definition) => ({
        name: definition.name,
        description: definition.description,
        inputSchema: definition.inputSchema,
        execute: async (input) => (await tools.execute(definition.name, input)).data,
      })),
    });
    // The assistant service falls back to the rule-based answer when a provider throws.
    if (!result) throw new Error('Gemini gave no answer.');
    const answer = result.value.trim();
    return { answer: answer || ASSISTANT_NOTICE_INCOMPLETE };
  }
}
