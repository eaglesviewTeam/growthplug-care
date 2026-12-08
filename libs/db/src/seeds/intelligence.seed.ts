import type { PrismaClient } from '../generated-client';

const DAY = 86_400_000;
const daysFromNow = (days: number) => new Date(new Date().setUTCHours(0, 0, 0, 0) + days * DAY);

const DEMO_UPDATES = [
  { title: 'Updated guidance on medicines management in care homes', source: 'Care Quality Commission', sourceUrl: 'https://example.org/demo/medicines-guidance', summary: 'Demonstration data: providers are reminded to review how medicines are stored, administered and recorded, including controlled drugs.', publishedDaysAgo: 20, effectiveInDays: 25, status: 'NEW' as const, createdDaysAgo: 10 },
  { title: 'Fire safety evacuation plans for residents with limited mobility', source: 'Fire safety regulator', sourceUrl: null, summary: 'Demonstration data: personal emergency evacuation plans must be reviewed at least every six months and after any change in a resident’s mobility.', publishedDaysAgo: 45, effectiveInDays: 60, status: 'REVIEWED' as const, createdDaysAgo: 30 },
  { title: 'Changes to staff recruitment checks', source: 'Department of Health and Social Care', sourceUrl: null, summary: 'Demonstration data: recruitment checks for new staff are being tightened from the start of next quarter.', publishedDaysAgo: 5, effectiveInDays: 90, status: 'NEW' as const, createdDaysAgo: 2 },
];

const STEPS = [
  { title: 'Review all open corrective actions with their owners and agree realistic dates', ownerSuggestion: 'Care home manager', dueInDays: 7, linkedReferences: [] as string[] },
  { title: 'Assess every requirement that has no review on record', ownerSuggestion: 'Compliance manager', dueInDays: 30, linkedReferences: [] as string[] },
  { title: 'Agree prevention steps for the incident category that comes up most', ownerSuggestion: 'Care home manager', dueInDays: 21, linkedReferences: [] as string[] },
];

/**
 * Demonstration regulatory updates and improvement plans for the CarePlus Paradise organisation.
 * Returns how many plans were created, so the caller can set the IMP reference sequence.
 */
export async function seedIntelligence(
  prisma: PrismaClient,
  context: { organisationId: string; year: number; homes: Map<string, string>; users: Map<string, string> },
): Promise<number> {
  const { organisationId, year, homes, users } = context;
  const actor = { id: users.get('compliance') as string, name: 'Kemi Brown' };

  for (const update of DEMO_UPDATES) {
    await prisma.regulatoryUpdate.create({
      data: {
        organisationId, title: update.title, source: update.source, sourceUrl: update.sourceUrl, summary: update.summary,
        publishedAt: daysFromNow(-update.publishedDaysAgo), effectiveDate: daysFromNow(update.effectiveInDays), status: update.status,
        reviewedById: update.status === 'REVIEWED' ? users.get('compliance') : null, reviewedAt: update.status === 'REVIEWED' ? daysFromNow(-3) : null,
        createdAt: daysFromNow(-update.createdDaysAgo), createdBy: actor,
      },
    });
  }

  const plans = [
    { home: 'OAK', title: 'Improvement plan: Oakfield House', status: 'DRAFT' as const, scope: 'Open and overdue corrective actions; Compliance requirements that are not met' },
    { home: null, title: 'Improvement plan: the group', status: 'IN_PROGRESS' as const, scope: 'Audit findings that keep coming back; Incident themes (counts only)' },
  ];
  for (const [index, plan] of plans.entries()) {
    await prisma.improvementPlan.create({
      data: {
        organisationId,
        careHomeId: plan.home ? (homes.get(plan.home) as string) : null,
        reference: `IMP-${year}-${String(index + 1).padStart(4, '0')}`,
        title: plan.title,
        scope: plan.scope,
        status: plan.status,
        isGenerated: true,
        content: {
          objective: `Bring ${plan.home ? 'Oakfield House' : 'the group'} back on track by dealing with open actions, repeat findings and compliance gaps.`,
          rootCauses: ['Demonstration data: owners may lack time or clear deadlines (likely, not proven).'],
          goals: [{ title: 'No corrective actions overdue', measure: 'Overdue corrective actions at zero', targetDate: daysFromNow(60).toISOString().slice(0, 10) }],
          steps: STEPS,
          risks: ['Steps may be started and not finished unless progress is reviewed regularly.'],
          successMeasures: ['Progress reviewed with management every month'],
          _provider: 'template',
        },
        ownerId: users.get('compliance'),
        approvedById: plan.status === 'IN_PROGRESS' ? users.get('sarah') : null,
        approvedAt: plan.status === 'IN_PROGRESS' ? daysFromNow(-5) : null,
        createdBy: actor,
      },
    });
  }
  return plans.length;
}
