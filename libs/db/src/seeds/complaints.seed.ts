import type { PrismaClient } from '../generated-client';

const DAY = 86_400_000;
const ACKNOWLEDGEMENT_DAYS = 3;
const RESPONSE_DAYS = 28;

interface SeedComplaintsInput {
  organisationId: string;
  /** Care home id by code, for example OAK. */
  homes: Map<string, string>;
  /** User id by demo key, for example oakfield. */
  users: Map<string, string>;
}

const startOfDay = (offsetDays: number) => new Date(new Date().setUTCHours(0, 0, 0, 0) + offsetDays * DAY);

/** A handful of complaints at different steps and deadline states, so the screens have something to show. */
export async function seedComplaints(prisma: PrismaClient, { organisationId, homes, users }: SeedComplaintsInput): Promise<void> {
  const year = new Date().getUTCFullYear();
  const plans = [
    { home: 'OAK', category: 'Communication', daysAgo: 1, name: 'Margaret Ellis', relationship: 'Daughter', resident: 'Joan Ellis', description: 'We were not told when Mum was moved to a different room. We found out when we arrived to visit.', status: 'RECEIVED' as const, channel: 'Phone', severity: 'LOW' as const },
    { home: 'OAK', category: 'Food and nutrition', daysAgo: 9, name: 'Peter Adeyemi', relationship: 'Son', resident: 'Grace Adeyemi', description: 'Meals have been arriving cold for the past two weeks and my mother has stopped finishing them.', status: 'INVESTIGATION' as const, handler: 'oakfield', acknowledgedDaysAgo: 8, channel: 'Email', severity: 'MEDIUM' as const },
    { home: 'ELM', category: 'Personal belongings', daysAgo: 33, name: 'Susan Clarke', relationship: 'Wife', resident: 'Robert Clarke', description: 'My husband’s watch has gone missing from his room and nobody has followed it up.', status: 'ASSIGNED' as const, handler: 'elm', acknowledgedDaysAgo: 30, channel: 'In person', severity: 'MEDIUM' as const },
    { home: 'OAK', category: 'Staff attitude or conduct', daysAgo: 60, name: 'Tom Reid', relationship: 'Nephew', resident: 'Alice Reid', description: 'A member of night staff spoke sharply to my aunt when she rang her call bell.', status: 'CLOSED' as const, handler: 'oakfield', acknowledgedDaysAgo: 58, outcome: 'PARTIALLY_UPHELD' as const, rating: 4, channel: 'Letter or card', severity: 'HIGH' as const },
  ];
  let number = 0;
  for (const plan of plans) {
    const careHomeId = homes.get(plan.home);
    if (!careHomeId) continue;
    number++;
    const receivedAt = startOfDay(-plan.daysAgo);
    const handlerId = plan.handler ? users.get(plan.handler) : undefined;
    const acknowledgedAt = plan.acknowledgedDaysAgo !== undefined ? startOfDay(-plan.acknowledgedDaysAgo) : null;
    const finished = plan.status === 'CLOSED';
    const complaint = await prisma.complaint.create({
      data: {
        organisationId,
        careHomeId,
        reference: `CMP-${year}-${String(number).padStart(4, '0')}`,
        category: plan.category,
        receivedAt,
        complainantName: plan.name,
        relationshipToResident: plan.relationship,
        residentName: plan.resident,
        description: plan.description,
        desiredOutcome: 'A proper explanation and for it not to happen again.',
        handlerId,
        status: plan.status,
        acknowledgementDue: new Date(receivedAt.getTime() + ACKNOWLEDGEMENT_DAYS * DAY),
        acknowledgedAt,
        responseDeadline: new Date(receivedAt.getTime() + RESPONSE_DAYS * DAY),
        responseSentAt: finished ? startOfDay(-plan.daysAgo + 20) : null,
        investigationDetails: plan.status === 'INVESTIGATION' || finished ? 'Spoke with the kitchen and the care team. Checked the trolley temperature log.' : null,
        resolution: finished ? 'Apologised to the family and gave the member of staff further coaching.' : null,
        outcome: finished ? plan.outcome : null,
        closedAt: finished ? startOfDay(-plan.daysAgo + 25) : null,
        satisfactionRating: finished ? plan.rating : null,
        satisfactionComments: finished ? 'Pleased it was taken seriously.' : null,
        providerType: 'Family member or friend',
        channel: plan.channel,
        severity: plan.severity,
        receivedById: users.get(plan.handler ?? 'oakfield'),
        acknowledgementMethod: acknowledgedAt ? 'Email' : null,
        investigationRequired: plan.status !== 'RECEIVED',
        actionsAlreadyTaken: plan.status === 'RECEIVED' ? null : 'Spoke with the resident and the family the same day.',
        notifiable: plan.severity === 'HIGH' ? 'UNDER_ASSESSMENT' : 'NOT_APPLICABLE',
        dutyOfCandour: plan.severity === 'HIGH' ? 'YES' : 'NO',
        resolvedState: finished ? 'PARTIALLY' : null,
        lessonsLearned: finished ? 'Night staff now have a short refresher on calm responses to call bells.' : null,
      },
    });
    await prisma.complaintCommunication.create({
      data: { organisationId, complaintId: complaint.id, direction: 'INBOUND', channel: 'Phone', summary: 'Complaint received.', occurredAt: receivedAt, recordedById: users.get('oakfield') ?? [...users.values()][0], recordedByName: 'Demo seed' },
    });
  }
  await prisma.referenceSequence.upsert({
    where: { organisationId_prefix_year: { organisationId, prefix: 'CMP', year } },
    create: { organisationId, prefix: 'CMP', year, lastValue: number },
    update: { lastValue: number },
  });
}
