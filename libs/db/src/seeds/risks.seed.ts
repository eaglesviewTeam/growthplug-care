import type { PrismaClient } from '../generated-client';

const DAY = 86_400_000;
const daysFromNow = (days: number) => new Date(new Date().setUTCHours(0, 0, 0, 0) + days * DAY);

/** Standard 5 x 5 limits, matching DEFAULT_RISK_SCORING_MODEL in shared-types. */
const REDUCTIONS = { NONE: 0, WEAK: 0.25, PARTIAL: 0.5, STRONG: 0.75 } as const;

interface DemoRisk {
  home: string;
  owner: string;
  title: string;
  category: string;
  description: string;
  likelihood: number;
  impact: number;
  controls: string;
  effectiveness: keyof typeof REDUCTIONS;
  plan: string;
  status: 'OPEN' | 'MITIGATING' | 'ACCEPTED';
  reviewInDays: number;
}

const DEMO_RISKS: DemoRisk[] = [
  { home: 'OAK', owner: 'oakfield', title: 'Falls on the first-floor corridor', category: 'Health and safety', description: 'Residents with reduced mobility use the first-floor corridor, where the flooring changes level by the east lounge.', likelihood: 4, impact: 4, controls: 'Handrails fitted; staff walk residents at night.', effectiveness: 'PARTIAL', plan: 'Level the flooring threshold and add motion-sensor lighting.', status: 'MITIGATING', reviewInDays: 20 },
  { home: 'OAK', owner: 'oakfield', title: 'Agency staff cover for night shifts', category: 'Staffing', description: 'Night shifts rely on agency staff who do not know residents or routines.', likelihood: 3, impact: 4, controls: 'Handover sheet and named buddy for each agency worker.', effectiveness: 'WEAK', plan: 'Recruit two permanent night carers.', status: 'OPEN', reviewInDays: -6 },
  { home: 'ELM', owner: 'elm', title: 'Medication fridge temperature out of range', category: 'Medication', description: 'The medication fridge has gone outside 2–8°C twice this quarter.', likelihood: 3, impact: 5, controls: 'Daily temperature log; spare fridge on site.', effectiveness: 'STRONG', plan: 'Replace the fridge and fit a remote alarm.', status: 'MITIGATING', reviewInDays: 45 },
  { home: 'WIL', owner: 'willow', title: 'Fire door wedged open in the dining room', category: 'Fire safety', description: 'The dining room fire door is often held open during meals.', likelihood: 5, impact: 5, controls: 'Reminder signs.', effectiveness: 'NONE', plan: 'Fit a magnetic hold-open device linked to the alarm.', status: 'OPEN', reviewInDays: 10 },
  { home: 'WIL', owner: 'willow', title: 'Visitor access to the resident database terminal', category: 'Information governance', description: 'The reception terminal is visible and unlocked at busy times.', likelihood: 2, impact: 3, controls: 'Screen lock after two minutes.', effectiveness: 'PARTIAL', plan: 'Move the terminal behind the desk.', status: 'ACCEPTED', reviewInDays: 120 },
];

/** Demo risks for the CarePlus Paradise organisation. Returns how many were created, for the reference sequence. */
export async function seedDemoRisks(
  prisma: PrismaClient,
  context: { organisationId: string; homes: Map<string, string>; users: Map<string, string>; year: number },
): Promise<number> {
  const { organisationId, homes, users, year } = context;
  for (const [index, risk] of DEMO_RISKS.entries()) {
    const inherent = risk.likelihood * risk.impact;
    const residual = risk.effectiveness === 'NONE' ? inherent : Math.max(1, Math.round(inherent * (1 - REDUCTIONS[risk.effectiveness])));
    await prisma.risk.create({
      data: {
        organisationId,
        careHomeId: homes.get(risk.home) as string,
        reference: `RSK-${year}-${String(index + 1).padStart(4, '0')}`,
        title: risk.title,
        category: risk.category,
        description: risk.description,
        ownerId: users.get(risk.owner) as string,
        identifiedAt: daysFromNow(-30),
        likelihood: risk.likelihood,
        impact: risk.impact,
        inherentScore: inherent,
        existingControls: risk.controls,
        controlEffectiveness: risk.effectiveness,
        residualScore: residual,
        mitigationPlan: risk.plan,
        actionOwnerId: users.get(risk.owner) as string,
        reviewDate: daysFromNow(risk.reviewInDays),
        status: risk.status,
        createdBy: { id: users.get('compliance'), name: 'Kemi Brown' },
      },
    });
  }
  return DEMO_RISKS.length;
}
