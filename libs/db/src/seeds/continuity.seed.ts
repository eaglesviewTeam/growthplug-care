import type { PrismaClient } from '../generated-client';

const DAY = 86_400_000;
const daysFromNow = (days: number) => new Date(new Date().setUTCHours(0, 0, 0, 0) + days * DAY);

interface DemoContact {
  name: string;
  role: string;
  phone: string;
  email?: string;
}

interface DemoPlan {
  /** Care home code, or null for a plan covering the whole organisation. */
  home: string | null;
  type: 'EMERGENCY' | 'BUSINESS_CONTINUITY' | 'EVACUATION' | 'PANDEMIC' | 'UTILITY_FAILURE' | 'OTHER';
  title: string;
  scenario: string;
  content: string;
  owner: string;
  author: string;
  status: 'DRAFT' | 'ACTIVE';
  testedDaysAgo: number | null;
  nextTestInDays: number | null;
  reviewInDays: number;
  contacts: DemoContact[];
}

const CONTACTS: DemoContact[] = [
  { name: 'On-call manager', role: 'First call in any emergency', phone: '07700 900101' },
  { name: 'Emergency services', role: 'Fire, police, ambulance', phone: '999' },
  { name: 'Group director', role: 'Tell once the situation is safe', phone: '07700 900102' },
];

const DEMO_PLANS: DemoPlan[] = [
  {
    home: 'OAK', type: 'EVACUATION', title: 'Fire evacuation: Oakfield House', owner: 'oakfield', author: 'oakfield', status: 'ACTIVE', testedDaysAgo: 100, nextTestInDays: 265, reviewInDays: 200,
    scenario: 'A fire or smoke alarm that cannot be cleared quickly.',
    content: 'Raise the alarm and call 999.\nMove residents horizontally to the nearest protected area, starting with those closest to the fire.\nUse the evacuation sledges for residents who cannot walk.\nTake the resident list and the emergency grab bag to the assembly point.\nDo not re-enter until the fire service says so.\n\nRoll call\nCheck every name against the resident list and the staff on duty.',
    contacts: [...CONTACTS, { name: 'Willow Court (receiving home)', role: 'Temporary shelter for up to 12 residents', phone: '07700 900111' }],
  },
  {
    home: 'WIL', type: 'UTILITY_FAILURE', title: 'Power failure: Willow Court', owner: 'willow', author: 'willow', status: 'ACTIVE', testedDaysAgo: null, nextTestInDays: null, reviewInDays: 20,
    scenario: 'Mains power is lost for more than one hour.',
    content: 'Check the generator has started and the emergency lighting is on.\nCall the electricity provider’s emergency line.\nMove residents on oxygen or powered mattresses to the rooms covered by the generator.\nKeep fridge and freezer doors closed and log temperatures every two hours.\nDecide with the on-call manager at four hours whether residents need to move.',
    contacts: [...CONTACTS, { name: 'Electricity emergency line', role: 'Report a power cut', phone: '105' }],
  },
  {
    home: null, type: 'PANDEMIC', title: 'Outbreak and pandemic plan', owner: 'compliance', author: 'compliance', status: 'ACTIVE', testedDaysAgo: 340, nextTestInDays: 25, reviewInDays: 90,
    scenario: 'A notifiable outbreak in any home.',
    content: 'Isolate affected residents and tell the local health protection team the same day.\nStop visiting except for end-of-life care.\nUse the outbreak checklist and keep a line list of every case.\nRe-allocate staff so nobody works across affected and unaffected areas.\nReview daily until two clear days have passed.',
    contacts: [{ name: 'Local health protection team', role: 'Report an outbreak', phone: '0300 303 8596' }, ...CONTACTS],
  },
  {
    home: 'ELM', type: 'EMERGENCY', title: 'General emergency plan: Elm Grove', owner: 'elm', author: 'elm', status: 'DRAFT', testedDaysAgo: null, nextTestInDays: null, reviewInDays: 365,
    scenario: 'Any emergency that is not covered by a specific plan.',
    content: 'Make everyone safe first.\nCall the emergency services if anyone is at risk.\nCall the on-call manager.\nWrite down what happened and when as you go.',
    contacts: CONTACTS,
  },
];

const DEMO_CHECKS = [
  { home: 'OAK', checkType: 'FIRE_DRILL', title: 'Fire drill', frequencyDays: 180, dueInDays: 40, assignee: 'oakfield', lastDaysAgo: 140, outcome: 'PASS' as const },
  { home: 'OAK', checkType: 'EMERGENCY_LIGHTING', title: 'Emergency lighting test', frequencyDays: 30, dueInDays: -4, assignee: 'oakfield', lastDaysAgo: 34, outcome: 'PASS' as const },
  { home: 'WIL', checkType: 'GENERATOR_TEST', title: 'Generator test run', frequencyDays: 30, dueInDays: 3, assignee: 'willow', lastDaysAgo: 27, outcome: 'FAIL' as const },
  { home: 'WIL', checkType: 'FIRE_DRILL', title: 'Fire drill', frequencyDays: 180, dueInDays: -20, assignee: 'willow', lastDaysAgo: 200, outcome: 'PASS' as const },
  { home: 'ELM', checkType: 'CONTACT_LIST', title: 'Emergency contact list check', frequencyDays: 90, dueInDays: 30, assignee: 'elm', lastDaysAgo: 60, outcome: 'PASS' as const },
  { home: 'ELM', checkType: 'EVACUATION_DRILL', title: 'Evacuation drill', frequencyDays: 180, dueInDays: 120, assignee: 'elm', lastDaysAgo: 60, outcome: 'PASS' as const },
];

/**
 * Demonstration continuity plans (one with a draft second version) and preparedness checks in different states.
 * Returns how many plans were created (not counting versions), so the caller can set the BCP reference sequence.
 */
export async function seedContinuity(
  prisma: PrismaClient,
  context: { organisationId: string; year: number; homes: Map<string, string>; users: Map<string, string> },
): Promise<number> {
  const { organisationId, year, homes, users } = context;
  const userId = (key: string) => users.get(key) as string;
  const reference = (index: number) => `BCP-${year}-${String(index).padStart(4, '0')}`;

  const createPlan = async (plan: DemoPlan, referenceValue: string, versionNumber: number, status: 'DRAFT' | 'ACTIVE' | 'ARCHIVED') => {
    const row = await prisma.continuityPlan.create({
      data: {
        organisationId,
        careHomeId: plan.home ? (homes.get(plan.home) as string) : null,
        reference: referenceValue,
        type: plan.type,
        title: plan.title,
        scenario: plan.scenario,
        content: plan.content,
        ownerId: userId(plan.owner),
        status,
        versionNumber,
        lastTestedAt: plan.testedDaysAgo === null ? null : daysFromNow(-plan.testedDaysAgo),
        nextTestDue: plan.nextTestInDays === null ? null : daysFromNow(plan.nextTestInDays),
        reviewDate: daysFromNow(plan.reviewInDays),
        createdBy: { id: userId(plan.author), name: plan.author },
      },
    });
    await prisma.continuityContact.createMany({ data: plan.contacts.map((contact, index) => ({ organisationId, planId: row.id, name: contact.name, role: contact.role, phone: contact.phone, email: contact.email ?? null, priority: index + 1 })) });
    return row;
  };

  for (const [index, plan] of DEMO_PLANS.entries()) await createPlan(plan, reference(index + 1), 1, plan.status);
  // A second version of the Oakfield plan is being drafted while the first stays live.
  await createPlan({ ...DEMO_PLANS[0], status: 'DRAFT', testedDaysAgo: 100, nextTestInDays: 265, content: `${DEMO_PLANS[0].content}\n\nNight staffing\nWith only two staff on duty, call the on-call manager before starting any horizontal evacuation.` }, `${reference(1)}-v2`, 2, 'DRAFT');

  for (const plan of DEMO_CHECKS) {
    const check = await prisma.preparednessCheck.create({
      data: {
        organisationId,
        careHomeId: homes.get(plan.home) as string,
        checkType: plan.checkType as never,
        title: plan.title,
        frequencyDays: plan.frequencyDays,
        nextDueAt: daysFromNow(plan.dueInDays),
        lastCompletedAt: daysFromNow(-plan.lastDaysAgo),
        assigneeId: userId(plan.assignee),
      },
    });
    await prisma.preparednessRecord.create({
      data: {
        organisationId,
        checkId: check.id,
        performedAt: daysFromNow(-plan.lastDaysAgo),
        performedById: userId(plan.assignee),
        outcome: plan.outcome,
        notes: plan.outcome === 'PASS' ? 'Completed with no problems.' : null,
        issues: plan.outcome === 'FAIL' ? 'The generator took four minutes to start. The fuel level was low.' : null,
        participants: plan.checkType.endsWith('DRILL') ? 14 : null,
      },
    });
  }
  return DEMO_PLANS.length;
}
