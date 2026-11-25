import type { PrismaClient } from '../generated-client';

const DAY = 86_400_000;
const daysFromNow = (days: number) => new Date(new Date().setUTCHours(0, 0, 0, 0) + days * DAY);

interface DemoCourse {
  code: string;
  name: string;
  category: string;
  validityMonths: number | null;
  audience: { allStaff?: boolean; roleKeys?: string[] };
}

const DEMO_COURSES: DemoCourse[] = [
  { code: 'FIRE', name: 'Fire safety awareness', category: 'Health and safety', validityMonths: 12, audience: { allStaff: true } },
  { code: 'MOVE', name: 'Moving and handling', category: 'Health and safety', validityMonths: 12, audience: { allStaff: true } },
  { code: 'SAFE', name: 'Safeguarding adults', category: 'Safeguarding', validityMonths: 36, audience: { allStaff: true } },
  { code: 'IPC', name: 'Infection prevention and control', category: 'Health and safety', validityMonths: 12, audience: { allStaff: true } },
  { code: 'MEDS', name: 'Safe handling of medicines', category: 'Clinical', validityMonths: 12, audience: { roleKeys: ['staff_member', 'care_home_manager'] } },
  { code: 'AID', name: 'Emergency first aid at work', category: 'Clinical', validityMonths: 36, audience: { roleKeys: ['care_home_manager'] } },
];

/** Months ago a person completed each course; null means never. Anyone not listed is fully in date. */
const DEMO_GAPS: Record<string, Record<string, number | null>> = {
  priya: { MOVE: 11, SAFE: 40, IPC: null },
  oakfield: { AID: 38 },
  elm: { MEDS: 13 },
};

const monthsAgo = (months: number) => {
  const date = new Date(new Date().setUTCHours(0, 0, 0, 0));
  date.setUTCMonth(date.getUTCMonth() - months);
  return date;
};
const monthsAfter = (date: Date, months: number) => {
  const result = new Date(date);
  result.setUTCMonth(result.getUTCMonth() + months);
  return result;
};

/**
 * A training catalogue, completions with a few gaps, a registration close to expiry, a lapsed competency
 * and supervision and appraisal dates, so the register and outstanding views have something to show.
 * Who needs each course is decided by the system roles the demo users already hold.
 */
export async function seedWorkforce(
  prisma: PrismaClient,
  context: { organisationId: string; users: Map<string, string> },
): Promise<void> {
  const { organisationId, users } = context;
  const courses = new Map<string, { id: string; validityMonths: number | null }>();
  for (const course of DEMO_COURSES) {
    const row = await prisma.trainingCourse.create({ data: { organisationId, code: course.code, name: course.name, category: course.category, validityMonths: course.validityMonths, audience: course.audience } });
    courses.set(course.code, { id: row.id, validityMonths: course.validityMonths });
  }

  const required: Record<string, string[]> = {
    sarah: ['FIRE', 'MOVE', 'SAFE', 'IPC'],
    compliance: ['FIRE', 'MOVE', 'SAFE', 'IPC'],
    regional: ['FIRE', 'MOVE', 'SAFE', 'IPC'],
    auditor: ['FIRE', 'MOVE', 'SAFE', 'IPC'],
    oakfield: ['FIRE', 'MOVE', 'SAFE', 'IPC', 'MEDS', 'AID'],
    willow: ['FIRE', 'MOVE', 'SAFE', 'IPC', 'MEDS', 'AID'],
    elm: ['FIRE', 'MOVE', 'SAFE', 'IPC', 'MEDS', 'AID'],
    priya: ['FIRE', 'MOVE', 'SAFE', 'IPC', 'MEDS'],
  };
  for (const [key, codes] of Object.entries(required)) {
    const userId = users.get(key);
    if (!userId) continue;
    for (const code of codes) {
      const course = courses.get(code);
      if (!course) continue;
      const gap = DEMO_GAPS[key]?.[code];
      if (gap === null) continue;
      const completedAt = monthsAgo(gap ?? 3);
      await prisma.trainingRecord.create({ data: { organisationId, userId, courseId: course.id, completedAt, expiresAt: course.validityMonths ? monthsAfter(completedAt, course.validityMonths) : null, recordedById: users.get('compliance') } });
    }
  }

  const manager = users.get('oakfield');
  if (manager) {
    await prisma.staffRegistration.create({ data: { organisationId, userId: manager, body: 'Care Quality Commission', registrationNumber: 'RM-100234', registeredAt: monthsAgo(24), expiresAt: daysFromNow(20), lastCheckedAt: monthsAgo(2) } });
    await prisma.staffQualification.create({ data: { organisationId, userId: manager, title: 'Level 5 Diploma in Leadership for Health and Social Care', awardingBody: 'City & Guilds', awardedAt: monthsAgo(60) } });
  }
  const careAssistant = users.get('priya');
  if (careAssistant) {
    await prisma.staffCompetency.create({ data: { organisationId, userId: careAssistant, competency: 'Medication administration', assessedAt: monthsAgo(13), assessorId: manager, isCompetent: true, nextDueAt: daysFromNow(-30) } });
    await prisma.staffQualification.create({ data: { organisationId, userId: careAssistant, title: 'Level 2 Certificate in Adult Care', awardingBody: 'NCFE', awardedAt: monthsAgo(30) } });
  }
  const supervised: Array<[string, number, number]> = [['priya', 4, 12], ['oakfield', 1, 3], ['willow', 2, 6], ['elm', 1, 14]];
  for (const [key, supervisionMonths, appraisalMonths] of supervised) {
    const userId = users.get(key);
    if (!userId) continue;
    await prisma.staffReview.create({ data: { organisationId, userId, type: 'SUPERVISION', occurredAt: monthsAgo(supervisionMonths), nextDueAt: monthsAfter(monthsAgo(supervisionMonths), 2), conductedById: users.get('regional') } });
    await prisma.staffReview.create({ data: { organisationId, userId, type: 'APPRAISAL', occurredAt: monthsAgo(appraisalMonths), nextDueAt: monthsAfter(monthsAgo(appraisalMonths), 12), conductedById: users.get('regional') } });
  }
}
