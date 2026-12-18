import type Anthropic from '@anthropic-ai/sdk';
import { MAX_TOOL_ITERATIONS } from '../constants/assistant.constants';
import type { AssistantToolRunner } from '../interfaces/assistant.interfaces';
import { AnthropicAssistantProvider, type AssistantMessagesClient } from './anthropic-assistant.provider';

const reply = (content: unknown[], stop_reason: string) => ({ content, stop_reason }) as unknown as Anthropic.Message;
const toolUse = (id: string, name = 'searchDocuments') => ({ type: 'tool_use', id, name, input: { query: 'falls' } });
const text = (value: string) => ({ type: 'text', text: value });

function runner(execute: AssistantToolRunner['execute']): AssistantToolRunner {
  return { definitions: [{ name: 'searchDocuments', description: 'd', inputSchema: { type: 'object', properties: {}, required: [], additionalProperties: false } }], execute, collectedReferences: () => [] };
}

function fakeClient(replies: Anthropic.Message[]) {
  const requests: Anthropic.MessageCreateParamsNonStreaming[] = [];
  const client: AssistantMessagesClient = { messages: { create: async (params) => { requests.push(JSON.parse(JSON.stringify(params))); return replies.shift() as Anthropic.Message; } } };
  return { client, requests };
}

describe('AnthropicAssistantProvider tool loop', () => {
  const input = (tools: AssistantToolRunner) => ({ question: 'Which policy covers falls?', systemPrompt: 'system', tools });

  it('runs requested tools, returns every result in one message, then answers', async () => {
    const executed: string[] = [];
    const { client, requests } = fakeClient([reply([toolUse('t1'), toolUse('t2', 'getDocument')], 'tool_use'), reply([text('See POL-1.')], 'end_turn')]);
    const provider = new AnthropicAssistantProvider(client, 'claude-sonnet-5-5');
    const result = await provider.answer(input(runner(async (name) => { executed.push(name); return { data: { ok: true }, references: [] }; })));
    expect(result.answer).toBe('See POL-1.');
    expect(executed).toEqual(['searchDocuments', 'getDocument']);
    const toolResults = requests[1].messages[2].content as Anthropic.ToolResultBlockParam[];
    expect(toolResults.map((block) => block.tool_use_id)).toEqual(['t1', 't2']);
    expect(requests[0].model).toBe('claude-sonnet-5-5');
    expect(requests[0].tool_choice).toEqual({ type: 'auto' });
  });

  it('reports a failed tool to the model as an error without leaking details', async () => {
    const { client, requests } = fakeClient([reply([toolUse('t1')], 'tool_use'), reply([text('Sorry, that failed.')], 'end_turn')]);
    await new AnthropicAssistantProvider(client, 'm').answer(input(runner(async () => { throw new Error('database password leaked'); })));
    const block = (requests[1].messages[2].content as Anthropic.ToolResultBlockParam[])[0];
    expect(block.is_error).toBe(true);
    expect(JSON.stringify(block)).not.toContain('password');
  });

  it('stops offering tools on the last round so the model has to answer', async () => {
    const replies = Array.from({ length: MAX_TOOL_ITERATIONS - 1 }, (_, index) => reply([toolUse(`t${index}`)], 'tool_use'));
    replies.push(reply([text('Done.')], 'end_turn'));
    const { client, requests } = fakeClient(replies);
    const result = await new AnthropicAssistantProvider(client, 'm').answer(input(runner(async () => ({ data: {}, references: [] }))));
    expect(result.answer).toBe('Done.');
    expect(requests).toHaveLength(MAX_TOOL_ITERATIONS);
    expect(requests[MAX_TOOL_ITERATIONS - 1].tool_choice).toEqual({ type: 'none' });
  });

  it('returns a safe message on a refusal', async () => {
    const { client } = fakeClient([reply([], 'refusal')]);
    const result = await new AnthropicAssistantProvider(client, 'm').answer(input(runner(async () => ({ data: {}, references: [] }))));
    expect(result.answer).toMatch(/could not answer/i);
  });
});
