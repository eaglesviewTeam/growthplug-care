import { ASSESSMENT_DEFINITIONS, nextAssessmentDue, scoreAssessment, type AssessmentType } from '@growthplug-care/shared-types';
import type { PrismaClient } from '../generated-client';

const DAY = 86_400_000;
const HOUR = 3_600_000;
const daysAgo = (days: number, hour = 9) => new Date(new Date().setUTCHours(hour, 0, 0, 0) - days * DAY);
const daysFromNow = (days: number) => daysAgo(-days, 0);

type Domain = 'Personal care' | 'Mobility and falls' | 'Nutrition and hydration' | 'Skin integrity';

interface DemoPlan {
  resident: string;
  domain: Domain;
  title: string;
  status: 'DRAFT' | 'ACTIVE' | 'UNDER_REVIEW';
  author: string;
  approver?: string;
  reviewInDays?: number;
  goals: string;
  interventions: string;
  review?: { daysAgo: number; outcome: 'NO_CHANGE' | 'UPDATED' | 'ESCALATED'; notes?: string };
}

interface DemoAssessment {
  resident: string;
  type: AssessmentType;
  /** An option index per question, in the order the questions are asked. */
  answers: number[];
  daysAgo: number;
  assessor: string;
}

/** Plans in every state. Residents are found by surname, so this only seeds those the residents seed created. */
const DEMO_PLANS: DemoPlan[] = [
  { resident: 'Ellis', domain: 'Mobility and falls', title: 'Moving safely with a walking frame', status: 'ACTIVE', author: 'oakfield', approver: 'sarah', reviewInDays: 12, goals: 'Stay mobile and avoid falls.', interventions: 'Walking frame within reach. Staff walk with her to the dining room at each meal. Check footwear each morning.', review: { daysAgo: 48, outcome: 'NO_CHANGE', notes: 'No falls. Plan still suits her.' } },
  { resident: 'Ellis', domain: 'Nutrition and hydration', title: 'Diabetic diet and fluids', status: 'UNDER_REVIEW', author: 'oakfield', approver: 'sarah', reviewInDays: -5, goals: 'Keep blood sugar steady and weight stable.', interventions: 'Diabetic meals. Offer a drink every two hours. Weigh weekly.', review: { daysAgo: 95, outcome: 'UPDATED', notes: 'Added a mid-afternoon snack.' } },
  { resident: 'Adeyemi', domain: 'Personal care', title: 'Support with washing and dressing', status: 'DRAFT', author: 'oakfield', goals: 'Keep his dignity and as much independence as possible.', interventions: 'Offer choices of clothes. Approach calmly and explain each step.' },
  { resident: 'Kowalski', domain: 'Mobility and falls', title: 'Wheelchair transfers', status: 'ACTIVE', author: 'willow', approver: 'sarah', reviewInDays: 20, goals: 'Transfer safely without injury.', interventions: 'Two carers for every transfer. Use the standing aid. Brakes on before every move.' },
];

const DEMO_ASSESSMENTS: DemoAssessment[] = [
  { resident: 'Ellis', type: 'FALLS', answers: [2, 1, 1, 1, 1, 0], daysAgo: 20, assessor: 'oakfield' },
  { resident: 'Ellis', type: 'NUTRITION', answers: [1, 0, 0], daysAgo: 12, assessor: 'oakfield' },
  { resident: 'Ellis', type: 'PRESSURE_ULCER', answers: [0, 1, 0, 0, 0, 0], daysAgo: 12, assessor: 'oakfield' },
  { resident: 'Adeyemi', type: 'PRESSURE_ULCER', answers: [1, 3, 1, 2, 1, 1], daysAgo: 40, assessor: 'oakfield' },
  { resident: 'Adeyemi', type: 'MENTAL_CAPACITY', answers: [2, 2, 1, 1], daysAgo: 25, assessor: 'oakfield' },
  { resident: 'Kowalski', type: 'MOBILITY', answers: [3, 3, 2, 2], daysAgo: 8, assessor: 'willow' },
  { resident: 'Doyle', type: 'FALLS', answers: [0, 0, 0, 0, 0, 0], daysAgo: 6, assessor: 'willow' },
  { resident: 'Banerjee', type: 'NUTRITION', answers: [2, 1, 0], daysAgo: 5, assessor: 'elm' },
];

/**
 * Care plans, assessments and readings for the demo residents, arranged so every part of the oversight view has
 * something to show: a review overdue, an assessment overdue, a flagged reading, weight loss, a high pressure ulcer
 * risk with no skin plan and no repositioning, a draft waiting for approval and residents with no plan.
 * Returns how many plans were created. The CP reference sequence is set here.
 */
export async function seedCare(
  prisma: PrismaClient,
  context: { organisationId: string; year: number; homes: Map<string, string>; users: Map<string, string> },
): Promise<number> {
  const { organisationId, year, users } = context;
  const residents = await prisma.resident.findMany({ where: { organisationId, status: { in: ['ADMITTED', 'ON_LEAVE', 'IN_HOSPITAL'] } }, select: { id: true, lastName: true, careHomeId: true } });
  const byName = new Map(residents.map((row) => [row.lastName, row]));
  const userId = (key: string) => users.get(key) as string;
  const actor = { id: userId('sarah'), name: 'Sarah Mitchell' };

  let number = 0;
  for (const plan of DEMO_PLANS) {
    const resident = byName.get(plan.resident);
    if (!resident) continue;
    number++;
    const approvedAt = plan.approver ? daysAgo(plan.review ? plan.review.daysAgo + 30 : 30) : null;
    const created = await prisma.carePlan.create({
      data: {
        organisationId,
        careHomeId: resident.careHomeId,
        residentId: resident.id,
        reference: `CP-${year}-${String(number).padStart(4, '0')}`,
        title: plan.title,
        domain: plan.domain,
        summary: 'Demonstration care plan.',
        goals: plan.goals,
        interventions: plan.interventions,
        status: plan.status,
        authorId: userId(plan.author),
        approvedById: plan.approver ? userId(plan.approver) : null,
        approvedAt,
        startDate: approvedAt,
        reviewDate: plan.reviewInDays === undefined ? null : daysFromNow(plan.reviewInDays),
        createdBy: actor,
      },
    });
    if (plan.review) {
      await prisma.careReview.create({
        data: { organisationId, carePlanId: created.id, reviewedAt: daysAgo(plan.review.daysAgo), reviewerId: userId(plan.approver ?? plan.author), outcome: plan.review.outcome, notes: plan.review.notes ?? null, nextReviewAt: plan.reviewInDays === undefined ? null : daysFromNow(plan.reviewInDays), residentInvolved: true, familyInvolved: false },
      });
    }
  }

  for (const entry of DEMO_ASSESSMENTS) {
    const resident = byName.get(entry.resident);
    if (!resident) continue;
    const definition = ASSESSMENT_DEFINITIONS[entry.type];
    const answers = Object.fromEntries(definition.questions.map((question, index) => [question.id, entry.answers[index]]));
    const result = scoreAssessment(definition, answers);
    const assessedAt = daysAgo(entry.daysAgo);
    await prisma.residentAssessment.create({
      data: {
        organisationId,
        careHomeId: resident.careHomeId,
        residentId: resident.id,
        type: entry.type,
        assessedAt,
        assessorId: userId(entry.assessor),
        score: result.score,
        riskLevel: result.riskLevel,
        answers: { answers, notes: null },
        outcome: result.bandLabel,
        nextDueAt: nextAssessmentDue(definition, result.riskLevel ?? 'LOW', assessedAt),
        createdBy: actor,
      },
    });
  }

  const observation = (residentId: string, careHomeId: string, type: string, recordedAt: Date, fields: { unit?: string; valueNumber?: number; valueSecondary?: number; valueText?: string; flag?: string }) =>
    ({
      organisationId,
      careHomeId,
      residentId,
      type: type as never,
      recordedAt,
      recordedById: userId('priya'),
      recordedByName: 'Priya Nair',
      unit: fields.unit ?? null,
      valueNumber: fields.valueNumber ?? null,
      valueSecondary: fields.valueSecondary ?? null,
      valueText: fields.valueText ?? null,
      isFlagged: !!fields.flag,
      flagReason: fields.flag ?? null,
    });
  const rows: ReturnType<typeof observation>[] = [];

  const ellis = byName.get('Ellis');
  if (ellis) {
    // Fourteen days of readings, with a weight that has dropped about 6 percent over the last month.
    const weights = [64.0, 63.1, 62.4, 60.0];
    weights.forEach((value, index) => {
      const dropped = index === weights.length - 1;
      rows.push(observation(ellis.id, ellis.careHomeId, 'WEIGHT', daysAgo(21 - index * 7, 8), { unit: 'kg', valueNumber: value, flag: dropped ? 'Weight is down 6.3% in 30 days.' : undefined }));
    });
    for (let day = 13; day >= 0; day--) {
      rows.push(observation(ellis.id, ellis.careHomeId, 'VITALS', daysAgo(day, 8), { unit: 'mmHg', valueNumber: 128 - (day % 4) * 3, valueSecondary: 78 - (day % 3) * 2 }));
      rows.push(observation(ellis.id, ellis.careHomeId, 'VITALS', daysAgo(day, 8), { unit: 'bpm', valueNumber: 72 + (day % 5) }));
      rows.push(observation(ellis.id, ellis.careHomeId, 'FLUID_INTAKE', daysAgo(day, 12), { unit: 'ml', valueNumber: 650 + (day % 3) * 100 }));
    }
  }

  const adeyemi = byName.get('Adeyemi');
  if (adeyemi) {
    // Last moved nine hours ago, though he is at high risk of pressure ulcers.
    rows.push(observation(adeyemi.id, adeyemi.careHomeId, 'REPOSITIONING', new Date(Date.now() - 9 * HOUR), { valueText: 'Left side' }));
    rows.push(observation(adeyemi.id, adeyemi.careHomeId, 'FOOD_INTAKE', daysAgo(0, 8), { unit: '%', valueNumber: 40 }));
  }

  const kowalski = byName.get('Kowalski');
  if (kowalski) {
    for (let day = 6; day >= 1; day--) rows.push(observation(kowalski.id, kowalski.careHomeId, 'VITALS', daysAgo(day, 8), { unit: 'mmHg', valueNumber: 118 + day, valueSecondary: 74 }));
    rows.push(observation(kowalski.id, kowalski.careHomeId, 'VITALS', new Date(Date.now() - 3 * HOUR), { unit: 'mmHg', valueNumber: 86, valueSecondary: 52, flag: 'Blood pressure 86/52 is outside the usual range.' }));
  }

  const banerjee = byName.get('Banerjee');
  if (banerjee) {
    rows.push(observation(banerjee.id, banerjee.careHomeId, 'WEIGHT', daysAgo(25, 8), { unit: 'kg', valueNumber: 58.0 }));
    rows.push(observation(banerjee.id, banerjee.careHomeId, 'WEIGHT', daysAgo(2, 8), { unit: 'kg', valueNumber: 54.0, flag: 'Weight is down 6.9% in 30 days.' }));
  }
  if (rows.length) await prisma.careObservation.createMany({ data: rows });

  await prisma.referenceSequence.upsert({
    where: { organisationId_prefix_year: { organisationId, prefix: 'CP', year } },
    create: { organisationId, prefix: 'CP', year, lastValue: number },
    update: { lastValue: number },
  });
  return number;
}
