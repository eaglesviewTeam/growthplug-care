import type Anthropic from '@anthropic-ai/sdk';
import { Logger } from '@nestjs/common';
import { ASSISTANT_MAX_OUTPUT_TOKENS, ASSISTANT_NOTICE_INCOMPLETE, ASSISTANT_NOTICE_REFUSED, MAX_TOOL_ITERATIONS } from '../constants/assistant.constants';
import type { AssistantProvider, AssistantProviderInput, AssistantProviderOutput, AssistantToolRunner } from '../interfaces/assistant.interfaces';

/** The one SDK call the provider needs, so tests can pass a fake instead of the network. */
export interface AssistantMessagesClient {
  messages: { create(params: Anthropic.MessageCreateParamsNonStreaming): Promise<Anthropic.Message> };
}

const TRUNCATED_NOTE = '\n\n(The answer was cut short. Ask a narrower question to see the rest.)';

/**
 * NOT ACTIVE. The assistant uses Gemini only for now (see AssistantService), so nothing creates this provider.
 * It is kept, with its tests, so Claude can be switched back on later by wiring it into AssistantService.
 * Answers with Claude, letting the model ask the tool runner for records instead of receiving a data dump.
 */
export class AnthropicAssistantProvider implements AssistantProvider {
  readonly name = 'anthropic' as const;
  readonly label: string;
  private readonly logger = new Logger(AnthropicAssistantProvider.name);

  constructor(
    private readonly client: AssistantMessagesClient,
    private readonly model: string,
  ) {
    this.label = `anthropic:${model}`;
  }

  async answer({ question, systemPrompt, tools }: AssistantProviderInput): Promise<AssistantProviderOutput> {
    const toolParams: Anthropic.Tool[] = tools.definitions.map((definition) => ({
      name: definition.name,
      description: definition.description,
      input_schema: definition.inputSchema,
      strict: true,
    }));
    const messages: Anthropic.MessageParam[] = [{ role: 'user', content: question }];

    for (let round = 0; round < MAX_TOOL_ITERATIONS; round++) {
      // On the last round the model may no longer call tools, so it must answer with what it has.
      const lastRound = round === MAX_TOOL_ITERATIONS - 1;
      const response = await this.client.messages.create({
        model: this.model,
        max_tokens: ASSISTANT_MAX_OUTPUT_TOKENS,
        system: systemPrompt,
        tools: toolParams,
        tool_choice: { type: lastRound ? 'none' : 'auto' },
        messages,
      });
      if (response.stop_reason === 'refusal') return { answer: ASSISTANT_NOTICE_REFUSED };

      const toolUses = response.content.filter((block): block is Anthropic.ToolUseBlock => block.type === 'tool_use');
      if (response.stop_reason !== 'tool_use' || !toolUses.length) {
        const answer = response.content.filter((block): block is Anthropic.TextBlock => block.type === 'text').map((block) => block.text).join('\n').trim();
        if (!answer) return { answer: ASSISTANT_NOTICE_INCOMPLETE };
        return { answer: response.stop_reason === 'max_tokens' ? `${answer}${TRUNCATED_NOTE}` : answer };
      }

      // Keep the model's whole turn (including any thinking blocks) and answer every tool call in one message.
      messages.push({ role: 'assistant', content: response.content });
      messages.push({ role: 'user', content: await Promise.all(toolUses.map((toolUse) => this.runTool(tools, toolUse))) });
    }
    return { answer: ASSISTANT_NOTICE_INCOMPLETE };
  }

  private async runTool(tools: AssistantToolRunner, toolUse: Anthropic.ToolUseBlock): Promise<Anthropic.ToolResultBlockParam> {
    try {
      const outcome = await tools.execute(toolUse.name, (toolUse.input ?? {}) as Record<string, unknown>);
      return { type: 'tool_result', tool_use_id: toolUse.id, content: JSON.stringify(outcome.data) };
    } catch (error) {
      this.logger.warn(`Tool ${toolUse.name} failed: ${error instanceof Error ? error.constructor.name : 'unknown error'}`);
      return { type: 'tool_result', tool_use_id: toolUse.id, content: 'That lookup failed. Tell the person you could not retrieve it.', is_error: true };
    }
  }
}
