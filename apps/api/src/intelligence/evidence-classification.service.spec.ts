import { IntelligenceAiService } from './ai/intelligence-ai.service';
import { EvidenceClassificationService } from './evidence-classification.service';
import type { IntelligenceMessagesClient } from './interfaces/intelligence.interfaces';

const requirement = { id: 'r1', reference: 'COMP-2026-0001', title: 'Fire risk assessment reviewed annually', category: { name: 'Health and safety' } };

function build(evidence: Record<string, unknown>, client: IntelligenceMessagesClient | null) {
  const created: Array<Record<string, unknown>> = [];
  const prisma = {
    evidence: { findFirst: jest.fn().mockResolvedValue(evidence) },
    evidenceClassification: { findFirst: jest.fn().mockResolvedValue(null), create: jest.fn(async ({ data }) => { created.push(data); return { id: 'c1' }; }), update: jest.fn() },
    complianceRequirement: { findMany: jest.fn().mockResolvedValue([requirement]) },
  };
  const service = new EvidenceClassificationService(prisma as never, {} as never, {} as never, new IntelligenceAiService(client, client ? 'claude-sonnet-5-5' : null));
  return { service, prisma, created };
}

const upload = { id: 'e1', organisationId: 'o1', title: 'Fire_Risk_Assessment.pdf', fileName: 'Fire_Risk_Assessment.pdf', description: null, category: null, linkedEntityType: null };

describe('EvidenceClassificationService.classify', () => {
  it('creates a rule-based suggestion without any client', async () => {
    const { service, created } = build(upload, null);
    await service.classify('o1', 'e1');
    expect(created[0]).toMatchObject({ suggestedCategory: 'Risk assessment', suggestedRequirementId: 'r1', status: 'SUGGESTED', provider: 'rules' });
  });

  it.each(['DocumentVersion', 'SafeguardingCase', 'Resident', 'CarePlan', 'ResidentAssessment'])('never classifies, or sends anywhere, files linked to %s', async (type) => {
    const client: IntelligenceMessagesClient = { messages: { create: jest.fn() } };
    const { service, created, prisma } = build({ ...upload, linkedEntityType: type }, client);
    expect(await service.classify('o1', 'e1')).toBeNull();
    expect(created).toHaveLength(0);
    expect(client.messages.create).not.toHaveBeenCalled();
    expect(prisma.complianceRequirement.findMany).not.toHaveBeenCalled();
  });

  it('refines with the model using only names and descriptions, and can only choose offered values', async () => {
    const client: IntelligenceMessagesClient = {
      messages: { create: jest.fn().mockResolvedValue({ stop_reason: 'end_turn', content: [{ type: 'text', text: '{"category":"Fire safety record","title":"Fire risk assessment 2026","requirementReference":"COMP-2026-0001","confidence":0.97}' }] }) },
    };
    const { service, created } = build({ ...upload, description: 'Annual review' }, client);
    await service.classify('o1', 'e1');
    const sent = (client.messages.create as jest.Mock).mock.calls[0][0];
    expect(JSON.stringify(sent)).not.toContain('storageKey');
    expect(sent.messages[0].content).toContain('<untrusted_content');
    expect(created[0]).toMatchObject({ suggestedTitle: 'Fire risk assessment 2026', suggestedRequirementId: 'r1', confidence: 0.95, provider: 'anthropic:claude-sonnet-5-5' });
  });

  it('keeps the rule-based suggestion when the model answers badly', async () => {
    const client: IntelligenceMessagesClient = { messages: { create: jest.fn().mockResolvedValue({ stop_reason: 'end_turn', content: [{ type: 'text', text: '{"category":"Invented"}' }] }) } };
    const { service, created } = build(upload, client);
    await service.classify('o1', 'e1');
    expect(created[0]).toMatchObject({ provider: 'rules', suggestedCategory: 'Risk assessment' });
  });
});
