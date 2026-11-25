import type { PrismaClient } from '../generated-client';

const DAY = 86_400_000;
const startOfToday = () => new Date(new Date().setUTCHours(0, 0, 0, 0));
const daysFromToday = (days: number) => new Date(startOfToday().getTime() + days * DAY);

type Result = 'PASS' | 'FAIL' | 'NA';
const line = (index: number, label: string, critical = false) => ({ id: `item-${index}`, label, critical });

const COMMUNAL_CHECKLIST = [line(1, 'Floors cleaned and dry'), line(2, 'Surfaces and handrails wiped with disinfectant', true), line(3, 'Bins emptied and liners replaced'), line(4, 'Soap and paper towels topped up'), line(5, 'Furniture wiped down')];
const SLUICE_CHECKLIST = [line(1, 'Sluice machine run and clean', true), line(2, 'Commodes and pans disinfected', true), line(3, 'Floor mopped'), line(4, 'Waste stored correctly')];

interface DemoSchedule {
  home: string;
  area: string;
  title: string;
  frequencyDays: number;
  checklist: typeof COMMUNAL_CHECKLIST;
  assignee: string;
}

const DEMO_SCHEDULES: DemoSchedule[] = [
  { home: 'OAK', area: 'Communal lounge and dining room', title: 'Daily communal area clean', frequencyDays: 1, checklist: COMMUNAL_CHECKLIST, assignee: 'priya' },
  { home: 'OAK', area: 'Sluice room', title: 'Weekly sluice deep clean', frequencyDays: 7, checklist: SLUICE_CHECKLIST, assignee: 'oakfield' },
  { home: 'WIL', area: 'Communal lounge and dining room', title: 'Daily communal area clean', frequencyDays: 1, checklist: COMMUNAL_CHECKLIST, assignee: 'willow' },
  { home: 'ELM', area: 'Sluice room', title: 'Weekly sluice deep clean', frequencyDays: 7, checklist: SLUICE_CHECKLIST, assignee: 'elm' },
];

const answers = (checklist: typeof COMMUNAL_CHECKLIST, failing: number[] = []) =>
  checklist.map((item, index) => ({ ...item, result: (failing.includes(index) ? 'FAIL' : 'PASS') as Result, note: failing.includes(index) ? 'Not done when checked' : null }));
const blank = (checklist: typeof COMMUNAL_CHECKLIST) => checklist.map((item) => ({ ...item, result: null, note: null }));

/**
 * Cleaning schedules with a mix of checks (done and verified, failed, due today, overdue), infection outbreaks at each
 * stage and IPC audits. Returns how many outbreaks were created, so the caller can set the IPC reference sequence.
 */
export async function seedHousekeeping(
  prisma: PrismaClient,
  context: { organisationId: string; year: number; homes: Map<string, string>; users: Map<string, string> },
): Promise<number> {
  const { organisationId, year, homes, users } = context;
  const user = (key: string) => users.get(key) as string;
  const home = (code: string) => homes.get(code) as string;
  const createdBy = { id: 'seed', name: 'Demo data' };

  for (const plan of DEMO_SCHEDULES) {
    const schedule = await prisma.cleaningSchedule.create({
      data: { organisationId, careHomeId: home(plan.home), area: plan.area, title: plan.title, frequencyDays: plan.frequencyDays, checklist: plan.checklist, assigneeId: user(plan.assignee), nextDueAt: daysFromToday(plan.frequencyDays), createdBy },
    });
    const base = { organisationId, careHomeId: schedule.careHomeId, scheduleId: schedule.id, area: plan.area, createdBy };
    // Yesterday's check: done and verified by someone else.
    await prisma.cleaningCheck.create({
      data: { ...base, scheduledFor: daysFromToday(-1), results: answers(plan.checklist), score: 100, passed: true, completedAt: daysFromToday(-1), completedById: user(plan.assignee), verifiedAt: new Date(), verifiedById: user('compliance') },
    });
    // Today's check is waiting to be done.
    await prisma.cleaningCheck.create({ data: { ...base, scheduledFor: startOfToday(), results: blank(plan.checklist) } });
  }
  // A failed check that has not been followed up, and an overdue one.
  await prisma.cleaningCheck.create({
    data: { organisationId, careHomeId: home('WIL'), area: 'First floor bathrooms', scheduledFor: daysFromToday(-3), results: answers(COMMUNAL_CHECKLIST, [1, 2]), score: 60, passed: false, completedAt: daysFromToday(-3), completedById: user('willow'), isSpotCheck: true, notes: 'Spot check during the morning walk-round.', createdBy },
  });
  await prisma.cleaningCheck.create({ data: { organisationId, careHomeId: home('ELM'), area: 'Kitchenette', scheduledFor: daysFromToday(-2), results: blank(SLUICE_CHECKLIST), createdBy } });

  const outbreaks = [
    { home: 'OAK', type: 'NOROVIRUS', status: 'SUSPECTED', title: 'Sickness on the first floor', startedDaysAgo: 1, area: 'First floor', residents: 2, staff: 0, measures: null, isolation: false, lead: 'oakfield' },
    { home: 'WIL', type: 'INFLUENZA', status: 'CONTAINED', title: 'Flu cases on the dementia unit', startedDaysAgo: 12, area: 'Dementia unit', residents: 5, staff: 2, measures: 'Cases isolated to their rooms, visiting restricted, enhanced cleaning twice daily.', isolation: true, lead: 'willow', reported: 10 },
    { home: 'ELM', type: 'SCABIES', status: 'CLOSED', title: 'Scabies in the west wing', startedDaysAgo: 60, area: 'West wing', residents: 3, staff: 1, measures: 'Treatment given to all affected and close contacts; linen hot-washed.', isolation: true, lead: 'elm', reported: 58, closed: 20 },
  ] as const;
  let number = 0;
  for (const plan of outbreaks) {
    number++;
    await prisma.ipcOutbreak.create({
      data: {
        organisationId,
        careHomeId: home(plan.home),
        reference: `IPC-${year}-${String(number).padStart(4, '0')}`,
        type: plan.type,
        status: plan.status,
        title: plan.title,
        startedAt: daysFromToday(-plan.startedDaysAgo),
        area: plan.area,
        residentsAffected: plan.residents,
        staffAffected: plan.staff,
        controlMeasures: plan.measures,
        isolationInPlace: plan.status === 'CLOSED' ? false : plan.isolation,
        leadId: user(plan.lead),
        reportedToAuthorityAt: 'reported' in plan ? daysFromToday(-plan.reported) : null,
        authorityReference: 'reported' in plan ? `HPT-${year}-${100 + number}` : null,
        containedAt: plan.status === 'CONTAINED' ? daysFromToday(-4) : plan.status === 'CLOSED' ? daysFromToday(-30) : null,
        closedAt: 'closed' in plan ? daysFromToday(-plan.closed) : null,
        closureNotes: plan.status === 'CLOSED' ? 'No new cases for 14 days and all treatment completed.' : null,
        lessonsLearned: plan.status === 'CLOSED' ? 'Earlier isolation and prompt reporting would have limited the spread.' : null,
        createdBy,
      },
    });
  }

  const audits = [
    { home: 'OAK', area: 'Whole home', daysAgo: 100, hand: 82, ppe: 78, env: 85 },
    { home: 'OAK', area: 'Whole home', daysAgo: 20, hand: 90, ppe: 88, env: 92 },
    { home: 'WIL', area: 'Whole home', daysAgo: 120, hand: 70, ppe: 65, env: 72 },
    { home: 'WIL', area: 'Whole home', daysAgo: 95, hand: 74, ppe: 70, env: 76 },
    { home: 'ELM', area: 'Whole home', daysAgo: 30, hand: 95, ppe: 92, env: 96 },
  ];
  for (const audit of audits) {
    const auditedAt = daysFromToday(-audit.daysAgo);
    await prisma.ipcAudit.create({
      data: {
        organisationId,
        careHomeId: home(audit.home),
        area: audit.area,
        auditedAt,
        auditorId: user('auditor'),
        handHygieneScore: audit.hand,
        ppeScore: audit.ppe,
        environmentScore: audit.env,
        overallScore: Math.round((audit.hand + audit.ppe + audit.env) / 3),
        findings: audit.hand < 80 ? 'Hand hygiene compliance below target; refresher sessions arranged.' : null,
        nextDueAt: new Date(auditedAt.getTime() + 90 * DAY),
        createdBy,
      },
    });
  }
  return number;
}
