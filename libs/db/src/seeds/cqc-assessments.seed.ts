import {
  DEFAULT_CQC_RATING_RULES,
  emptyConcerns,
  normaliseQuestions,
  rateAssessment,
  ratingFromPercent,
  scoreItem,
  type CqcDomain,
  type CqcRating,
  type EngineItem,
  type QuestionResponse,
} from '@growthplug-care/shared-types';
import type { PrismaClient } from '../generated-client';
import { fileSafe, storeDemoPdf } from './evidence.seed';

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

/** Answers for one demo item: enough Yes answers, each with the evidence attached, to land in the wanted rating. */
function demoResponses(questionCount: number, wanted: CqcRating, evidenceId: string): QuestionResponse[] {
  const yesCount = [...Array(questionCount + 1).keys()].reverse().find((count) => ratingFromPercent((count / questionCount) * 100) === wanted) ?? Math.ceil(questionCount / 2);
  return Array.from({ length: questionCount }, (_, index) => (index < yesCount ? { answer: 'YES', comment: 'Seen on site.', evidenceIds: [evidenceId] } : { answer: 'NO', comment: 'Not yet in place.', evidenceIds: [] }));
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

  const make = async (spec: { reference: number; name: string; home: string; kind: 'QUALITY_STATEMENTS' | 'KLOES'; domains: CqcDomain[]; status: 'APPROVED' | 'IN_PROGRESS' | 'PENDING_REVIEW'; answered: number; type: 'PERIODIC' | 'FOLLOW_UP'; category: 'INTERNAL' | 'CROSS_HOME'; lead: string; reviewer: string; approver: string; submitter?: string; daysAgo: number }) => {
    const careHomeId = homes.get(spec.home) as string;
    const reference = `CQCA-${year}-${String(spec.reference).padStart(4, '0')}`;
    const chosenFramework = spec.kind === 'QUALITY_STATEMENTS' ? framework : kloeFramework;
    const source = (spec.kind === 'QUALITY_STATEMENTS' ? statements : kloes).filter((entry) => entry.domains.some((domain) => spec.domains.includes(domain)));
    const leadId = users.get(spec.lead) as string;
    const file = await storeDemoPdf(organisationId, `${spec.name} walk-round notes`, [`Inspection ${reference}`, `Lead: ${spec.lead}`, 'Notes, photos and records checked during the inspection.']);
    const evidence = await prisma.evidence.create({
      data: {
        organisationId, careHomeId, title: `${spec.name} walk-round notes`, category: 'Inspection evidence', fileName: `${fileSafe(spec.name)}-notes.pdf`, mimeType: 'application/pdf', sizeBytes: file.size, storageKey: file.key,
        source: 'Inspections', uploadedById: leadId, evidenceDate: new Date(Date.now() - spec.daysAgo * DAY), verificationStatus: 'VERIFIED', verifiedById: users.get('compliance'), verifiedAt: new Date(Date.now() - spec.daysAgo * DAY),
      },
    });
    const itemData = source.map((entry, index) => {
      const answered = index < Math.round(source.length * spec.answered);
      const questions = normaliseQuestions(entry.assessmentQuestions);
      const pattern = RATING_PATTERNS[entry.domain as CqcDomain];
      const responses = answered && questions.length ? demoResponses(questions.length, pattern[indexInDomain(source, index) % pattern.length], evidence.id) : [];
      const calculated = scoreItem(questions, responses, DEFAULT_CQC_RATING_RULES.scoring);
      return {
        itemKind: spec.kind === 'QUALITY_STATEMENTS' ? 'STATEMENT' : 'KLOE', sourceId: entry.id, reference: entry.reference, title: 'title' in entry ? entry.title : entry.question, description: entry.description,
        domain: entry.domain, domains: entry.domains, questions: entry.assessmentQuestions as never, expectedOutcomes: entry.expectedOutcomes, sourceVersion: entry.version, sortOrder: index,
        answers: responses as never, score: calculated.score, calculatedRating: calculated.rating, rating: calculated.rating,
        respondedById: answered ? leadId : null, respondedAt: answered ? new Date(Date.now() - spec.daysAgo * DAY) : null, comments: answered ? 'Checked on site and against the records.' : null,
      };
    });
    const engineItems: EngineItem[] = itemData.map((item) => ({ domains: item.domains as CqcDomain[], rating: item.rating, score: item.score, overridden: false }));
    const result = rateAssessment({ domains: spec.domains, items: engineItems, concerns: emptyConcerns(), rules: DEFAULT_CQC_RATING_RULES, methodology: { version: methodology.version, name: methodology.name } });
    const decided = spec.status === 'APPROVED';
    const row = await prisma.cqcAssessment.create({
      data: {
        organisationId, reference, name: spec.name, careHomeId, frameworkId: chosenFramework.id, frameworkIds: [chosenFramework.id], frameworkKind: spec.kind,
        frameworkVersion: `${chosenFramework.name}, ${itemData.length} items, demo`, domains: spec.domains as never, category: spec.category,
        periodStart: new Date(Date.now() - (spec.daysAgo + 90) * DAY), periodEnd: new Date(Date.now() - spec.daysAgo * DAY), leadId, reviewerId: users.get(spec.reviewer), approverId: users.get(spec.approver), type: spec.type, status: spec.status,
        result: spec.status === 'IN_PROGRESS' ? undefined : (result as never), approvedResult: decided ? (result as never) : undefined, overallRating: decided ? (result.overall.rating as never) : undefined,
        submittedById: spec.submitter ? users.get(spec.submitter) : undefined, submittedAt: spec.submitter ? new Date(Date.now() - (spec.daysAgo - 1) * DAY) : undefined,
        reviewedById: decided ? users.get(spec.reviewer) : undefined, reviewedAt: decided ? new Date(Date.now() - (spec.daysAgo - 2) * DAY) : undefined,
        decidedById: decided ? users.get(spec.approver) : undefined, decidedAt: decided ? new Date(Date.now() - (spec.daysAgo - 3) * DAY) : undefined,
        decisionComments: decided ? 'Reviewed the evidence behind each domain.' : undefined, items: { create: itemData as never },
      },
    });
    await prisma.evidence.update({ where: { id: evidence.id }, data: { linkedEntityType: 'CqcAssessment', linkedEntityId: row.id, links: { create: { organisationId, entityType: 'CqcAssessment', entityId: row.id } } } });
    return row;
  };

  const all: CqcDomain[] = ['SAFE', 'EFFECTIVE', 'CARING', 'RESPONSIVE', 'WELL_LED'];
  const oakfield = await make({ reference: 1, name: 'Annual mock inspection', home: 'OAK', kind: 'QUALITY_STATEMENTS', domains: all, status: 'APPROVED', answered: 1, type: 'PERIODIC', category: 'INTERNAL', lead: 'oakfield', reviewer: 'elm', approver: 'compliance', submitter: 'oakfield', daysAgo: 20 });
  await make({ reference: 2, name: 'Cross-home mock inspection', home: 'MIL', kind: 'KLOES', domains: all, status: 'IN_PROGRESS', answered: 0.45, type: 'PERIODIC', category: 'CROSS_HOME', lead: 'compliance', reviewer: 'oakfield', approver: 'compliance', daysAgo: 5 });
  await make({ reference: 3, name: 'Quarterly mock inspection', home: 'ELM', kind: 'QUALITY_STATEMENTS', domains: ['SAFE', 'EFFECTIVE'], status: 'PENDING_REVIEW', answered: 1, type: 'PERIODIC', category: 'INTERNAL', lead: 'elm', reviewer: 'compliance', approver: 'compliance', submitter: 'elm', daysAgo: 3 });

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
