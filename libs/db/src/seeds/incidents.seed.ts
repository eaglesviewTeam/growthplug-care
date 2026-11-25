import { DEFAULT_INCIDENT_CATEGORIES } from '@growthplug-care/shared-types';
import type { PrismaClient } from '../generated-client';

const HOUR = 3_600_000;

interface DemoIncident {
  home: string;
  category: string;
  kind: 'INCIDENT' | 'NEAR_MISS' | 'ACCIDENT' | 'HAZARD';
  title: string;
  hoursAgo: number;
  severity: 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';
  status: 'REPORTED' | 'TRIAGE' | 'INVESTIGATION' | 'REVIEW' | 'ACTION_MANAGEMENT' | 'CLOSED';
  location: string;
  description: string;
  reporter: string;
  investigator?: string;
}

const DEMO_INCIDENTS: DemoIncident[] = [
  { home: 'OAK', category: 'Falls', kind: 'ACCIDENT', title: 'Resident found on the floor beside bed', hoursAgo: 5, severity: 'HIGH', status: 'REPORTED', location: 'Room 14', description: 'A resident was found sitting on the floor beside their bed at the start of the early round. No visible injury. Call bell was within reach.', reporter: 'priya' },
  { home: 'OAK', category: 'Medication-related events', kind: 'INCIDENT', title: 'Evening medication given 90 minutes late', hoursAgo: 60, severity: 'MEDIUM', status: 'INVESTIGATION', location: 'Medication room', description: 'The evening round started late because of an emergency call-out. Three residents received medication later than prescribed.', reporter: 'priya', investigator: 'oakfield' },
  { home: 'WIL', category: 'Fire and safety events', kind: 'HAZARD', title: 'Fire door wedged open on first floor', hoursAgo: 120, severity: 'HIGH', status: 'REVIEW', location: 'First floor corridor', description: 'A fire door was found wedged open with a chair during the afternoon walk-round.', reporter: 'willow', investigator: 'compliance' },
  { home: 'ELM', category: 'Equipment-related incidents', kind: 'NEAR_MISS', title: 'Hoist sling fraying noticed before use', hoursAgo: 240, severity: 'MEDIUM', status: 'ACTION_MANAGEMENT', location: 'Room 6', description: 'A carer noticed fraying on a hoist sling before using it and swapped it. Sling removed from service.', reporter: 'elm', investigator: 'regional' },
  { home: 'OAK', category: 'Injuries', kind: 'ACCIDENT', title: 'Skin tear while assisting with dressing', hoursAgo: 720, severity: 'LOW', status: 'CLOSED', location: 'Room 9', description: 'A minor skin tear to the forearm happened during dressing. First aid given and the wound dressed.', reporter: 'priya', investigator: 'oakfield' },
];

/**
 * Starter categories for the demo organisation plus a handful of incidents at each stage.
 * Returns how many incidents were created, so the caller can set the INC reference sequence.
 */
export async function seedIncidents(
  prisma: PrismaClient,
  context: { organisationId: string; year: number; homes: Map<string, string>; users: Map<string, string> },
): Promise<number> {
  const { organisationId, year, homes, users } = context;
  await prisma.incidentCategory.createMany({
    data: DEFAULT_INCIDENT_CATEGORIES.map((name, index) => ({ organisationId, name, sortOrder: index })),
    skipDuplicates: true,
  });
  const categories = new Map((await prisma.incidentCategory.findMany({ where: { organisationId } })).map((row) => [row.name, row.id]));
  await prisma.incidentEscalationRule.create({ data: { organisationId, name: 'Critical incidents', minimumSeverity: 'CRITICAL', notifyHomeManager: true, notifyUserIds: [users.get('sarah') as string], requireExternalReview: true } });

  const now = Date.now();
  for (const [index, plan] of DEMO_INCIDENTS.entries()) {
    const reportedAt = new Date(now - plan.hoursAgo * HOUR);
    const settled = ['REVIEW', 'ACTION_MANAGEMENT', 'CLOSED'].includes(plan.status);
    await prisma.incident.create({
      data: {
        organisationId,
        careHomeId: homes.get(plan.home) as string,
        reference: `INC-${year}-${String(index + 1).padStart(4, '0')}`,
        kind: plan.kind,
        categoryId: categories.get(plan.category) as string,
        title: plan.title,
        incidentAt: new Date(reportedAt.getTime() - HOUR),
        reportedAt,
        location: plan.location,
        description: plan.description,
        peopleInvolved: [{ name: 'Resident (initials only)', role: 'Resident', type: 'RESIDENT' }],
        severity: plan.severity,
        status: plan.status,
        reporterId: users.get(plan.reporter) as string,
        investigatorId: plan.investigator ? (users.get(plan.investigator) as string) : null,
        investigationFindings: settled ? 'Reviewed with the staff on duty and the records checked.' : null,
        rootCause: settled ? 'A gap in the handover routine.' : null,
        closedAt: plan.status === 'CLOSED' ? new Date(now - 24 * HOUR) : null,
        closedById: plan.status === 'CLOSED' ? (users.get('compliance') as string) : null,
        closureComments: plan.status === 'CLOSED' ? 'Wound healed, no further action needed.' : null,
        createdBy: { id: users.get(plan.reporter), name: 'Demo seed' },
      },
    });
  }
  return DEMO_INCIDENTS.length;
}
