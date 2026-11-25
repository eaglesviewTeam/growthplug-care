import type { AssistantProviderName, AssistantReference, RequestUser } from '@growthplug-care/shared-types';

/** One thing the model may ask for. The schema is JSON Schema, sent to the model as the tool's input. */
export interface AssistantToolDefinition {
  name: string;
  description: string;
  inputSchema: { type: 'object'; properties: Record<string, unknown>; required: string[]; additionalProperties: false };
}

export interface AssistantToolOutcome {
  /** What the model sees. Never contains safeguarding data, personal names or narrative text from incidents or complaints. */
  data: unknown;
  references: AssistantReference[];
}

/** Runs tools for one question, always as the person asking. */
export interface AssistantToolRunner {
  definitions: AssistantToolDefinition[];
  execute(name: string, input: Record<string, unknown>): Promise<AssistantToolOutcome>;
  /** Every reference returned by every tool call so far. */
  collectedReferences(): AssistantReference[];
}

export interface AssistantProviderInput {
  question: string;
  systemPrompt: string;
  tools: AssistantToolRunner;
}

export interface AssistantProviderOutput {
  answer: string;
}

export interface AssistantProvider {
  readonly name: AssistantProviderName;
  /** Written to the interaction log, for example `anthropic:claude-sonnet-5-5`. */
  readonly label: string;
  answer(input: AssistantProviderInput): Promise<AssistantProviderOutput>;
}

export interface AssistantToolContext {
  user: RequestUser;
  careHomeId?: string;
  today: Date;
}
