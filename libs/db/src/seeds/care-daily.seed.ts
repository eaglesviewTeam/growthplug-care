import type { PrismaClient } from '../generated-client';

const EVERY_DAY = [0, 1, 2, 3, 4, 5, 6];
const DEMO_ACTIVITIES: Record<string, { title: string; dueTime: string; instructions: string }[]> = {
  'Personal care': [
    { title: 'Help with washing and dressing', dueTime: '09:30', instructions: 'Offer a choice of clothes.' },
    { title: 'Help to brush teeth', dueTime: '10:00', instructions: 'Morning mouth care.' },
  ],
  'Mobility and falls': [{ title: 'Walk to the lounge with the frame', dueTime: '11:00', instructions: 'One carer alongside.' }],
  'Nutrition and hydration': [{ title: 'Offer a drink and record it', dueTime: '15:00', instructions: 'Aim for 1.5 litres a day.' }],
};

/** Assigns the demo carer to some residents and gives plans in use something to do each day. */
export async function seedCareDaily(prisma: PrismaClient, context: { organisationId: string; users: Map<string, string> }): Promise<void> {
  const { organisationId, users } = context;
  const carer = users.get('priya') as string;
  const assignment = await prisma.userRoleAssignment.findFirst({ where: { userId: carer, careHomeId: { not: null } } });
  if (!assignment?.careHomeId) return;
  const residents = await prisma.resident.findMany({ where: { organisationId, careHomeId: assignment.careHomeId, status: 'ADMITTED' }, orderBy: { lastName: 'asc' }, take: 2 });
  for (const resident of residents) {
    await prisma.careAssignment.create({ data: { organisationId, careHomeId: resident.careHomeId, residentId: resident.id, userId: carer, startsOn: new Date('2026-01-01'), assignedById: users.get('sarah') as string } });
  }
  const plans = await prisma.carePlan.findMany({ where: { organisationId, status: { in: ['ACTIVE', 'UNDER_REVIEW'] } } });
  for (const plan of plans) {
    for (const activity of DEMO_ACTIVITIES[plan.domain] ?? []) {
      await prisma.careActivity.create({ data: { ...activity, days: EVERY_DAY, organisationId, careHomeId: plan.careHomeId, residentId: plan.residentId, carePlanId: plan.id } });
    }
  }
}
