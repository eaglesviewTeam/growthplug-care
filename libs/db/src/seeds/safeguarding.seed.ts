import type { PrismaClient } from '../generated-client';

const DAY = 86_400_000;

interface DemoCase {
  home: string;
  category: string;
  individual: string;
  daysAgo: number;
  severity: 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';
  status: 'RAISED' | 'ASSESSMENT' | 'INVESTIGATION' | 'FOLLOW_UP' | 'CLOSED';
  referral: 'NOT_REQUIRED' | 'PENDING' | 'REFERRED' | 'ACKNOWLEDGED' | 'OUTCOME_RECEIVED';
  description: string;
  reporter: string;
  lead?: string;
  confidential?: boolean;
}

const DEMO_CASES: DemoCase[] = [
  { home: 'OAK', category: 'Neglect and acts of omission', individual: 'Demo resident A', daysAgo: 1, severity: 'HIGH', status: 'RAISED', referral: 'NOT_REQUIRED', description: 'Demonstration data: a carer was worried that a resident had not been helped to reposition overnight.', reporter: 'priya', confidential: true },
  { home: 'OAK', category: 'Financial or material abuse', individual: 'Demo resident B', daysAgo: 9, severity: 'MEDIUM', status: 'INVESTIGATION', referral: 'PENDING', description: 'Demonstration data: a family member raised a question about missing personal money.', reporter: 'oakfield', lead: 'sarah' },
  { home: 'WIL', category: 'Emotional or psychological abuse', individual: 'Demo resident C', daysAgo: 30, severity: 'MEDIUM', status: 'FOLLOW_UP', referral: 'ACKNOWLEDGED', description: 'Demonstration data: a visitor reported an unkind exchange between a staff member and a resident.', reporter: 'willow', lead: 'sarah' },
];

/**
 * A few demonstration cases, led by the organisation administrator who holds every permission.
 * Returns how many were created, so the caller can set the SG reference sequence.
 */
export async function seedSafeguarding(
  prisma: PrismaClient,
  context: { organisationId: string; year: number; homes: Map<string, string>; users: Map<string, string> },
): Promise<number> {
  const { organisationId, year, homes, users } = context;
  for (const [index, plan] of DEMO_CASES.entries()) {
    const closed = plan.status === 'CLOSED';
    await prisma.safeguardingCase.create({
      data: {
        organisationId,
        careHomeId: homes.get(plan.home) as string,
        reference: `SG-${year}-${String(index + 1).padStart(4, '0')}`,
        concernCategory: plan.category,
        individualName: plan.individual,
        raisedAt: new Date(Date.now() - plan.daysAgo * DAY),
        description: plan.description,
        severity: plan.severity,
        status: plan.status,
        referralStatus: plan.referral,
        referralAgency: ['REFERRED', 'ACKNOWLEDGED', 'OUTCOME_RECEIVED'].includes(plan.referral) ? 'Local authority safeguarding team' : undefined,
        referralDate: ['REFERRED', 'ACKNOWLEDGED', 'OUTCOME_RECEIVED'].includes(plan.referral) ? new Date(Date.now() - (plan.daysAgo - 1) * DAY) : undefined,
        isConfidential: plan.confidential ?? false,
        reporterId: users.get(plan.reporter) as string,
        leadId: plan.lead ? users.get(plan.lead) : undefined,
        closedAt: closed ? new Date() : undefined,
        reviewDate: plan.status === 'FOLLOW_UP' ? new Date(Date.now() + 7 * DAY) : undefined,
      },
    });
  }
  return DEMO_CASES.length;
}
