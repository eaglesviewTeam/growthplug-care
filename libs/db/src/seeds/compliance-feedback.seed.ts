import type { PrismaClient } from '../generated-client';
import type { ComplianceFeedbackSeedContext, ComplianceFeedbackSeedCounts } from './compliance-feedback.types';
import { DEMO_COMPLIMENTS, DEMO_INSPECTION_OUTCOMES, DEMO_LESSONS } from './demo-compliance-feedback.constants';
import { fileSafe, storeDemoPdf } from './evidence.seed';

const DAY = 86_400_000;
const daysAgo = (days: number) => new Date(Date.now() - days * DAY);
const monthsAgo = (months: number) => {
  const date = new Date();
  date.setUTCMonth(date.getUTCMonth() - months);
  return date;
};
const referenceOf = (prefix: string, year: number, number: number) => `${prefix}-${year}-${String(number).padStart(4, '0')}`;

/** A demo PDF filed as evidence and linked to one record, so it shows under that record's group in Evidence Management. */
async function attachEvidence(prisma: PrismaClient, context: ComplianceFeedbackSeedContext, record: { entityType: string; entityId: string; careHomeId: string | null; title: string; uploadedBy: string; daysAgo: number }) {
  const file = await storeDemoPdf(context.organisationId, record.title, [record.title, 'Kept as evidence for the record it is linked to.']);
  await prisma.evidence.create({
    data: {
      organisationId: context.organisationId, careHomeId: record.careHomeId, title: record.title, category: 'Supporting document', fileName: `${fileSafe(record.title)}.pdf`, mimeType: 'application/pdf',
      sizeBytes: file.size, storageKey: file.key, source: 'Upload', uploadedById: context.users.get(record.uploadedBy) as string, evidenceDate: daysAgo(record.daysAgo),
      expiryDate: new Date(Date.now() + 365 * DAY), verificationStatus: 'PENDING', linkedEntityType: record.entityType, linkedEntityId: record.entityId,
      links: { create: { organisationId: context.organisationId, entityType: record.entityType, entityId: record.entityId } },
    },
  });
}

/**
 * The newer Compliance demo data: official CQC outcomes for each home, compliments, lessons learned from actions, and
 * evidence filed under audits and feedback. Run after audits, complaints and the CQC actions exist.
 */
export async function seedComplianceFeedback(prisma: PrismaClient, context: ComplianceFeedbackSeedContext): Promise<ComplianceFeedbackSeedCounts> {
  const { organisationId, year, homes, users } = context;

  let outcomes = 0;
  for (const outcome of DEMO_INSPECTION_OUTCOMES) {
    const careHomeId = homes.get(outcome.home);
    if (!careHomeId) continue;
    outcomes++;
    const inspectedAt = monthsAgo(outcome.monthsAgo);
    await prisma.inspectionOutcome.create({
      data: {
        organisationId, careHomeId, reference: referenceOf('OIR', year, outcomes), inspectorBody: 'CQC', inspectedAt, publishedAt: new Date(inspectedAt.getTime() + 42 * DAY),
        overallRating: outcome.overall, domainRatings: outcome.domains as never, summary: outcome.summary,
      },
    });
  }

  let compliments = 0;
  const complimentIds: Array<{ id: string; careHomeId: string }> = [];
  for (const compliment of DEMO_COMPLIMENTS) {
    const careHomeId = homes.get(compliment.home);
    const receivedById = users.get(compliment.receivedBy);
    if (!careHomeId || !receivedById) continue;
    compliments++;
    const receivedAt = daysAgo(compliment.daysAgo);
    const row = await prisma.compliment.create({
      data: {
        organisationId, careHomeId, reference: referenceOf('CPL', year, compliments), providerType: compliment.providerType, providerName: compliment.providerName, receivedAt, receivedById,
        channel: compliment.channel, nature: compliment.nature, details: compliment.details, staffIds: compliment.staff.map((key) => users.get(key)).filter((id): id is string => !!id),
        shareWithTeam: compliment.shared, staffRecognition: compliment.staff.length > 0, acknowledged: compliment.acknowledged,
        acknowledgedAt: compliment.acknowledged ? new Date(receivedAt.getTime() + DAY) : null, acknowledgementMethod: compliment.acknowledged ? 'Written' : null,
        sharedAt: compliment.shared ? new Date(receivedAt.getTime() + DAY) : null,
      },
    });
    complimentIds.push({ id: row.id, careHomeId });
  }

  const actions = await prisma.correctiveAction.findMany({ where: { organisationId, title: { in: DEMO_LESSONS.flatMap((lesson) => (lesson.actionTitle ? [lesson.actionTitle] : [])) } }, select: { id: true, title: true, reference: true } });
  let lessons = 0;
  for (const lesson of DEMO_LESSONS) {
    const action = actions.find((entry) => entry.title === lesson.actionTitle);
    lessons++;
    const createdAt = daysAgo(lesson.daysAgo);
    await prisma.lessonLearned.create({
      data: {
        organisationId, careHomeId: lesson.home ? homes.get(lesson.home) ?? null : null, reference: referenceOf('LL', year, lessons), title: lesson.title,
        whatHappened: lesson.whatHappened, whatWeLearned: lesson.whatWeLearned, whatWeWillChange: lesson.whatWeWillChange, sourceGroup: lesson.sourceGroup,
        correctiveActionId: action?.id ?? null, sourceReference: action?.reference ?? null, sourceTitle: action?.title ?? null, shareScope: lesson.shareScope, status: lesson.status,
        ownerId: users.get(lesson.owner) as string, sharedAt: lesson.status === 'SHARED' ? createdAt : null, createdAt,
      },
    });
  }

  // Evidence under the Audit and Feedback groups, so each Evidence Management tab has something in it.
  const audit = await prisma.audit.findFirst({ where: { organisationId }, orderBy: { reference: 'asc' }, select: { id: true, careHomeId: true } });
  if (audit) await attachEvidence(prisma, context, { entityType: 'Audit', entityId: audit.id, careHomeId: audit.careHomeId, title: 'Medicines audit sample sheets', uploadedBy: 'auditor', daysAgo: 4 });
  const complaint = await prisma.complaint.findFirst({ where: { organisationId, status: 'INVESTIGATION' }, select: { id: true, careHomeId: true } });
  if (complaint) await attachEvidence(prisma, context, { entityType: 'Complaint', entityId: complaint.id, careHomeId: complaint.careHomeId, title: 'Meal trolley temperature log', uploadedBy: 'oakfield', daysAgo: 7 });
  if (complimentIds[0]) await attachEvidence(prisma, context, { entityType: 'Compliment', entityId: complimentIds[0].id, careHomeId: complimentIds[0].careHomeId, title: 'Thank-you card from the Shaw family', uploadedBy: 'oakfield', daysAgo: 2 });

  return { outcomes, compliments, lessons };
}
