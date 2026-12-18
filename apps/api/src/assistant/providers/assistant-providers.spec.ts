import { MAX_TOOL_ITERATIONS } from '../constants/assistant.constants';
import type { AssistantToolRunner } from '../interfaces/assistant.interfaces';
import { wrapUntrusted } from '../helpers/prompt.helper';
import { buildReference } from '../helpers/reference.helper';
import { GeminiAssistantProvider } from './gemini-assistant.provider';
import { LocalAssistantProvider } from './local-assistant.provider';

function runner(execute: AssistantToolRunner['execute']): AssistantToolRunner {
  return { definitions: [{ name: 'searchDocuments', description: 'd', inputSchema: { type: 'object', properties: {}, required: [], additionalProperties: false } }], execute, collectedReferences: () => [] };
}

describe('GeminiAssistantProvider', () => {
  const input = (tools: AssistantToolRunner) => ({ question: 'Which policy covers falls?', systemPrompt: 'system', tools });
  const fakeAi = (value: string | null) => {
    const withTools = jest.fn().mockResolvedValue(value === null ? null : { value, provider: 'gemini:test' });
    return { ai: { withTools } as never, withTools };
  };

  it('hands the model the question, the instructions and the tools, and returns its answer', async () => {
    const { ai, withTools } = fakeAi('See POL-1.');
    const executed: string[] = [];
    const result = await new GeminiAssistantProvider(ai).answer(input(runner(async (name) => { executed.push(name); return { data: { ok: true }, references: [] }; })));
    expect(result.answer).toBe('See POL-1.');
    const request = withTools.mock.calls[0][0];
    expect(request).toMatchObject({ instructions: 'system', prompt: 'Which policy covers falls?', maximumSteps: MAX_TOOL_ITERATIONS });
    expect(await request.tools[0].execute({ query: 'falls' })).toEqual({ ok: true });
    expect(executed).toEqual(['searchDocuments']);
  });

  it('throws when Gemini gives no answer, so the service falls back to the rule-based one', async () => {
    await expect(new GeminiAssistantProvider(fakeAi(null).ai).answer(input(runner(async () => ({ data: {}, references: [] }))))).rejects.toThrow();
  });

  it('says the answer was incomplete when the model returns nothing', async () => {
    const result = await new GeminiAssistantProvider(fakeAi('  ').ai).answer(input(runner(async () => ({ data: {}, references: [] }))));
    expect(result.answer).toMatch(/could not/i);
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
