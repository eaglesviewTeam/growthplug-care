import type Anthropic from '@anthropic-ai/sdk';
import { MAX_TOOL_ITERATIONS } from '../constants/assistant.constants';
import type { AssistantToolRunner } from '../interfaces/assistant.interfaces';
import { wrapUntrusted } from '../helpers/prompt.helper';
import { buildReference } from '../helpers/reference.helper';
import { AnthropicAssistantProvider, type AssistantMessagesClient } from './anthropic-assistant.provider';
import { LocalAssistantProvider } from './local-assistant.provider';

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

describe('LocalAssistantProvider', () => {
  const document = { reference: 'POL-2026-0001', title: 'Falls prevention policy', kind: 'POLICY', version: '2.0', reviewDate: null, excerpt: wrapUntrusted('POL-2026-0001', 'Staff must complete a falls risk assessment on admission.') };
  const tools = (data: Record<string, unknown>): AssistantToolRunner => runner(async (name) => ({ data: data[name] ?? {}, references: [buildReference('DOCUMENT', 'id-1', 'POL-2026-0001', 'Falls prevention policy')] }));

  it('answers a policy search from keyword retrieval, with the excerpt unwrapped', async () => {
    const { answer } = await new LocalAssistantProvider().answer({ question: 'Which policy covers falls?', systemPrompt: '', tools: tools({ searchDocuments: { documents: [document] } }) });
    expect(answer).toContain('Falls prevention policy (POL-2026-0001');
    expect(answer).toContain('falls risk assessment');
    expect(answer).not.toContain('untrusted_content');
  });

  it('says so when nothing matches', async () => {
    const { answer } = await new LocalAssistantProvider().answer({ question: 'xyzzy', systemPrompt: '', tools: tools({ searchDocuments: { documents: [], note: 'No published document the person can read matches those words.' } }) });
    expect(answer).toMatch(/no published document/i);
  });

  it('summarises overdue actions and states when access is missing', async () => {
    const overdue = { totalOverdue: 2, actions: [{ reference: 'ACT-1', title: 'Fix door', priority: 'HIGH', careHome: 'Oakfield', daysOverdue: 12, hasOwner: false }] };
    const withData = await new LocalAssistantProvider().answer({ question: 'Summarise our overdue actions', systemPrompt: '', tools: tools({ listOverdueActions: overdue }) });
    expect(withData.answer).toContain('2 corrective actions are overdue');
    expect(withData.answer).toContain('no owner yet');
    const denied = await new LocalAssistantProvider().answer({ question: 'Summarise our overdue actions', systemPrompt: '', tools: tools({ listOverdueActions: { error: 'x', totalOverdue: 0, actions: [] } }) });
    expect(denied.answer).toMatch(/not available to you/i);
  });

  it('makes suggestions only, and drafts a report from several lookups', async () => {
    const data = { getRecurringFindings: { periodDays: 365, recurring: [{ title: 'Fire door wedged', severity: 'HIGH', timesRaised: 3, careHomesAffected: 2, mostRecentAudit: 'AUD-1' }] }, listOverdueActions: { totalOverdue: 0, actions: [] }, getComplianceScore: { score: 80, applicable: 10, careHomes: 2, breakdown: { COMPLIANT: 8 } }, getIncidentSummary: { periodDays: 90, incidents: 'not available to this person', complaints: 'not available to this person' } };
    const suggestion = await new LocalAssistantProvider().answer({ question: 'Suggest corrective actions', systemPrompt: '', tools: tools(data) });
    expect(suggestion.answer).toMatch(/suggestions only/i);
    expect(suggestion.answer).toContain('Fire door wedged');
    const report = await new LocalAssistantProvider().answer({ question: 'Draft a management report', systemPrompt: '', tools: tools(data) });
    expect(report.answer).toContain('80%');
    expect(report.answer).toContain('Suggested next steps');
  });
});
