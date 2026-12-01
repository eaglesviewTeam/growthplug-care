import { DEFAULT_CQC_RATING_RULES, emptyConcerns, rateAssessment, type CqcDomain, type CqcRating, type EngineItem } from '@growthplug-care/shared-types';
import type { PrismaClient } from '../generated-client';

const DAY = 86_400_000;
/** Demo responses, repeated down each domain, so the domains come out differently. */
const RATING_PATTERNS: Record<CqcDomain, CqcRating[]> = {
  SAFE: ['GOOD', 'GOOD', 'OUTSTANDING', 'GOOD', 'GOOD', 'REQUIRES_IMPROVEMENT', 'GOOD', 'GOOD'],
  EFFECTIVE: ['GOOD', 'OUTSTANDING', 'GOOD', 'GOOD', 'GOOD', 'GOOD'],
  CARING: ['OUTSTANDING', 'OUTSTANDING', 'OUTSTANDING', 'GOOD', 'OUTSTANDING'],
  RESPONSIVE: ['GOOD', 'GOOD', 'REQUIRES_IMPROVEMENT', 'GOOD', 'GOOD', 'OUTSTANDING', 'GOOD'],
  WELL_LED: ['REQUIRES_IMPROVEMENT', 'REQUIRES_IMPROVEMENT', 'GOOD', 'REQUIRES_IMPROVEMENT', 'REQUIRES_IMPROVEMENT', 'GOOD', 'REQUIRES_IMPROVEMENT', 'GOOD'],
};

interface Context {
  organisationId: string;
  homes: Map<string, string>;
  users: Map<string, string>;
}

/** The position of an item among the items of its own domain. */
const indexInDomain = (source: Array<{ domain: string }>, index: number) => source.slice(0, index).filter((entry) => entry.domain === source[index].domain).length;

/** Verified, in-date evidence for each statement in this home, the same way the API counts it. */
async function evidenceCounts(prisma: PrismaClient, organisationId: string, careHomeId: string, statementIds: string[]): Promise<Map<string, number>> {
  const requirements = await prisma.complianceRequirement.findMany({ where: { organisationId, qualityStatements: { some: { id: { in: statementIds } } } }, select: { id: true, qualityStatements: { select: { id: true } } } });
  const links = await prisma.evidenceLink.findMany({
    where: {
      organisationId,
      OR: [{ entityType: 'QualityStatement', entityId: { in: statementIds } }, { entityType: 'ComplianceRequirement', entityId: { in: requirements.map((entry) => entry.id) } }],
      evidence: { deletedAt: null, verificationStatus: 'VERIFIED', OR: [{ careHomeId }, { careHomeId: null }], AND: [{ OR: [{ expiryDate: null }, { expiryDate: { gt: new Date() } }] }] },
    },
    select: { entityType: true, entityId: true, evidenceId: true },
  });
  const found = new Map<string, Set<string>>();
  const add = (id: string, evidenceId: string) => found.set(id, (found.get(id) ?? new Set()).add(evidenceId));
  for (const link of links) {
    if (link.entityType === 'ComplianceRequirement') for (const statement of requirements.find((entry) => entry.id === link.entityId)?.qualityStatements ?? []) add(statement.id, link.evidenceId);
    else add(link.entityId, link.evidenceId);
  }
  return new Map([...found.entries()].map(([id, set]) => [id, set.size]));
}

/**
 * Demo rating rules, three assessments in different states (approved, in progress, waiting for approval) and a few
 * improvement actions from CQC sources. Returns how many references of each kind were used, so the sequences can follow.
 */
export async function seedCqcAssessments(prisma: PrismaClient, context: Context): Promise<{ assessments: number; actions: number }> {
  const { organisationId, homes, users } = context;
  const year = new Date().getUTCFullYear();
  const methodology = await prisma.cqcRatingMethodology.create({ data: { organisationId, name: 'Default rating rules', version: 1, status: 'ACTIVE', rules: DEFAULT_CQC_RATING_RULES as never, notes: 'Starting rules for the rating engine.', activatedAt: new Date() } });
  const framework = await prisma.assessmentFramework.findFirst({ where: { organisationId, name: { contains: 'single assessment' } } });
  const kloeFramework = await prisma.assessmentFramework.findFirst({ where: { organisationId, name: { contains: 'lines of enquiry' } } });
  if (!framework || !kloeFramework) return { assessments: 0, actions: 0 };
  const statements = await prisma.qualityStatement.findMany({ where: { frameworkId: framework.id, status: 'PUBLISHED' }, orderBy: [{ domain: 'asc' }, { sortOrder: 'asc' }] });
  const kloes = await prisma.kloe.findMany({ where: { frameworkId: kloeFramework.id, status: 'PUBLISHED' }, orderBy: [{ domain: 'asc' }, { sortOrder: 'asc' }] });

  const make = async (spec: { reference: number; name: string; home: string; kind: 'QUALITY_STATEMENTS' | 'KLOES'; domains: CqcDomain[]; status: 'APPROVED' | 'IN_PROGRESS' | 'PENDING_REVIEW'; answered: number; type: 'INITIAL' | 'PERIODIC' | 'FOLLOW_UP'; lead: string; submitter?: string; approver?: string; daysAgo: number }) => {
    const careHomeId = homes.get(spec.home) as string;
    const source = (spec.kind === 'QUALITY_STATEMENTS' ? statements : kloes).filter((entry) => spec.domains.includes(entry.domain));
    const counts = await evidenceCounts(prisma, organisationId, careHomeId, source.map((entry) => entry.id));
    const itemData = source.map((entry, index) => {
      const answered = index < Math.round(source.length * spec.answered);
      return {
        itemKind: spec.kind === 'QUALITY_STATEMENTS' ? 'STATEMENT' : 'KLOE', sourceId: entry.id, reference: entry.reference, title: 'title' in entry ? entry.title : entry.question, description: entry.description,
        domain: entry.domain, questions: entry.assessmentQuestions as never, expectedOutcomes: entry.expectedOutcomes, sourceVersion: entry.version, sortOrder: index,
        rating: answered ? RATING_PATTERNS[entry.domain as CqcDomain][indexInDomain(source, index) % RATING_PATTERNS[entry.domain as CqcDomain].length] : null, respondedById: answered ? users.get(spec.lead) : null, respondedAt: answered ? new Date(Date.now() - spec.daysAgo * DAY) : null,
        comments: answered ? 'Checked on site and against the records.' : null,
      };
    });
    const engineItems: EngineItem[] = itemData.map((item) => ({ domain: item.domain, rating: item.rating, insufficientEvidence: false, evidenceCount: counts.get(item.sourceId) ?? 0 }));
    const result = rateAssessment({ domains: spec.domains, items: engineItems, concerns: emptyConcerns(), rules: DEFAULT_CQC_RATING_RULES, methodology: { version: methodology.version, name: methodology.name } });
    const decided = spec.status === 'APPROVED';
    return prisma.cqcAssessment.create({
      data: {
        organisationId, reference: `CQCA-${year}-${String(spec.reference).padStart(4, '0')}`, name: spec.name, careHomeId, frameworkId: spec.kind === 'QUALITY_STATEMENTS' ? framework.id : kloeFramework.id, frameworkKind: spec.kind,
        frameworkVersion: `${spec.kind === 'QUALITY_STATEMENTS' ? framework.name : kloeFramework.name}, ${itemData.length} items, demo`, domains: spec.domains as never,
        periodStart: new Date(Date.now() - (spec.daysAgo + 90) * DAY), periodEnd: new Date(Date.now() - spec.daysAgo * DAY), leadId: users.get(spec.lead) as string, type: spec.type, status: spec.status,
        result: spec.status === 'IN_PROGRESS' ? undefined : (result as never), approvedResult: decided ? (result as never) : undefined, overallRating: decided ? (result.overall.rating as never) : undefined,
        submittedById: spec.submitter ? users.get(spec.submitter) : undefined, submittedAt: spec.submitter ? new Date(Date.now() - (spec.daysAgo - 1) * DAY) : undefined,
        decidedById: decided && spec.approver ? users.get(spec.approver) : undefined, decidedAt: decided ? new Date(Date.now() - (spec.daysAgo - 3) * DAY) : undefined,
        decisionComments: decided ? 'Reviewed the evidence behind each domain.' : undefined, items: { create: itemData as never },
      },
    });
  };

  const all: CqcDomain[] = ['SAFE', 'EFFECTIVE', 'CARING', 'RESPONSIVE', 'WELL_LED'];
  const oakfield = await make({ reference: 1, name: 'Annual CQC Assessment', home: 'OAK', kind: 'QUALITY_STATEMENTS', domains: all, status: 'APPROVED', answered: 1, type: 'PERIODIC', lead: 'oakfield', submitter: 'oakfield', approver: 'compliance', daysAgo: 20 });
  await make({ reference: 2, name: 'CQC Self-Assessment', home: 'MIL', kind: 'KLOES', domains: all, status: 'IN_PROGRESS', answered: 0.45, type: 'INITIAL', lead: 'compliance', daysAgo: 5 });
  await make({ reference: 3, name: 'Quarterly Assessment', home: 'ELM', kind: 'QUALITY_STATEMENTS', domains: ['SAFE', 'EFFECTIVE'], status: 'PENDING_REVIEW', answered: 1, type: 'PERIODIC', lead: 'elm', submitter: 'elm', daysAgo: 3 });

  const actions = [
    { title: 'Update safeguarding training', home: 'OAK', priority: 'HIGH', owner: 'oakfield', status: 'IN_PROGRESS', source: 'CQC_ASSESSMENT', sourceId: oakfield.id, sourceReference: oakfield.reference, rootCause: 'Refresher dates were not tracked against the training matrix.', plan: 'Book refreshers for every member of staff and add expiry alerts.', due: 21 },
    { title: 'Improve medication audit process', home: 'MIL', priority: 'CRITICAL', owner: 'compliance', status: 'OPEN', source: 'REGULATORY_BREACH', sourceReference: 'Notice of proposal 2026-14', rootCause: 'Audit sample was too small to catch recording gaps.', plan: 'Widen the audit sample and add a second check at handover.', due: 10 },
    { title: 'Review fire evacuation procedures', home: 'ELM', priority: 'HIGH', owner: 'elm', status: 'SUBMITTED', source: 'INSPECTION', sourceReference: 'Fire service visit, November', rootCause: 'Evacuation plans were not updated after a layout change.', plan: 'Revise the plans and run a night-time drill.', due: -2 },
  ];
  for (const [index, action] of actions.entries()) {
    const careHomeId = homes.get(action.home) as string;
    await prisma.correctiveAction.create({
      data: {
        organisationId, careHomeId, reference: `ACT-${year}-${String(900 + index).padStart(4, '0')}`, title: action.title, sourceType: action.source as never, sourceId: action.sourceId ?? null, sourceReference: action.sourceReference,
        priority: action.priority as never, riskLevel: action.priority as never, ownerId: users.get(action.owner), managerId: users.get('compliance'), dueDate: new Date(Date.now() + action.due * DAY),
        rootCause: action.rootCause, actionPlan: action.plan, verificationRequirements: 'Evidence of the change, checked by the compliance manager.', status: action.status as never,
        progress: action.status === 'SUBMITTED' ? 100 : action.status === 'IN_PROGRESS' ? 40 : 0, submittedAt: action.status === 'SUBMITTED' ? new Date() : null,
      },
    });
  }
  return { assessments: 3, actions: actions.length };
}
