import type { PrismaService } from '@growthplug-care/db';
import { DEFAULT_RISK_SCORING_MODEL, hasPermission, trainingCompliancePercent, type PermissionKey, type RiskBandThresholds } from '@growthplug-care/shared-types';
import { percentOf, rangeWhere, yesNo } from '../helpers/report-filters.helper';
import { loadTrainingRows } from '../helpers/workforce-training.helper';
import type { ReportDefinition } from '../interfaces/report-definition.interface';

const COMPLIANCE_TARGET = 80;
const OPEN_INCIDENT = ['REPORTED', 'TRIAGE', 'INVESTIGATION', 'REVIEW', 'ACTION_MANAGEMENT'] as never[];
const OPEN_COMPLAINT = ['RECEIVED', 'ACKNOWLEDGED', 'ASSIGNED', 'INVESTIGATION', 'RESPONSE'] as never[];
const WORKABLE_ACTION = ['OPEN', 'ASSIGNED', 'IN_PROGRESS', 'REJECTED', 'REOPENED'] as never[];

type CountByHome = Map<string, number>;
const toMap = (rows: Array<{ careHomeId: string | null; _count: { _all: number } }>): CountByHome => new Map(rows.filter((row) => row.careHomeId).map((row) => [row.careHomeId as string, row._count._all]));

export function createGroupReports(prisma: PrismaService): ReportDefinition[] {
  return [
    {
      key: 'home-comparison',
      title: 'Home performance comparison',
      description: 'One row per care home: compliance, audits, overdue work, incidents, risks, complaints and training side by side, so weaker homes stand out.',
      group: 'Group',
      permission: 'dashboard:view',
      filters: ['regionId', 'careHomeId', 'startDate', 'endDate'],
      dateBasis: 'date the audit was submitted (used for the audit average only)',
      statusLabel: null,
      statusOptions: [],
      categoryLabel: null,
      ownerLabel: null,
      columns: [
        { key: 'careHome', label: 'Care home', kind: 'text' },
        { key: 'region', label: 'Region', kind: 'text' },
        { key: 'complianceScore', label: 'Compliance score', kind: 'percent' },
        { key: 'auditAverage', label: 'Average audit score', kind: 'percent' },
        { key: 'overdueActions', label: 'Overdue actions', kind: 'number' },
        { key: 'openIncidents', label: 'Open incidents', kind: 'number' },
        { key: 'highRisks', label: 'High or critical risks', kind: 'number' },
        { key: 'openComplaints', label: 'Open complaints', kind: 'number' },
        { key: 'overdueComplaints', label: 'Overdue complaints', kind: 'number' },
        { key: 'openSafeguarding', label: 'Open safeguarding cases', kind: 'number' },
        { key: 'acknowledgement', label: 'Policy acknowledgement', kind: 'percent' },
        { key: 'training', label: 'Training compliance', kind: 'percent' },
        { key: 'needsAttention', label: 'Needs attention', kind: 'text' },
      ],
      async run(context, window) {
        const can = (key: PermissionKey, homeId: string) => hasPermission(context.user.access, key, homeId);
        const homeIds = context.homeIds;
        const base = { organisationId: context.organisationId, careHomeId: { in: homeIds } };
        const model = await prisma.riskScoringModel.findUnique({ where: { organisationId: context.organisationId }, select: { bandThresholds: true } });
        const thresholds = (model?.bandThresholds as unknown as RiskBandThresholds | undefined) ?? DEFAULT_RISK_SCORING_MODEL.bandThresholds;
        const [compliance, audits, actions, incidents, risks, complaints, lateComplaints, safeguarding, acknowledgements, training] = await Promise.all([
          prisma.complianceAssignment.groupBy({ by: ['careHomeId', 'status'], where: base, _count: { _all: true } }),
          prisma.audit.groupBy({ by: ['careHomeId'], where: { ...base, score: { not: null }, ...rangeWhere('submittedAt', context.range) }, _avg: { score: true } }),
          prisma.correctiveAction.groupBy({ by: ['careHomeId'], where: { ...base, status: { in: WORKABLE_ACTION }, dueDate: { lt: context.today } }, _count: { _all: true } }),
          prisma.incident.groupBy({ by: ['careHomeId'], where: { ...base, status: { in: OPEN_INCIDENT } }, _count: { _all: true } }),
          prisma.risk.groupBy({ by: ['careHomeId'], where: { ...base, status: { in: ['OPEN', 'MITIGATING'] }, residualScore: { gt: thresholds.medium } }, _count: { _all: true } }),
          prisma.complaint.groupBy({ by: ['careHomeId'], where: { ...base, status: { in: OPEN_COMPLAINT } }, _count: { _all: true } }),
          prisma.complaint.groupBy({ by: ['careHomeId'], where: { ...base, status: { in: OPEN_COMPLAINT }, responseSentAt: null, responseDeadline: { lt: context.today } }, _count: { _all: true } }),
          prisma.safeguardingCase.groupBy({ by: ['careHomeId'], where: { ...base, status: { not: 'CLOSED' } }, _count: { _all: true } }),
          prisma.documentAcknowledgement.groupBy({ by: ['careHomeId', 'status'], where: { organisationId: context.organisationId, careHomeId: { in: homeIds }, status: { in: ['PENDING', 'ACKNOWLEDGED'] } }, _count: { _all: true } }),
          homeIds.some((id) => can('workforce:view', id)) ? loadTrainingRows(prisma, context) : Promise.resolve([]),
        ]);

        const complianceByHome = new Map<string, Record<string, number>>();
        for (const entry of compliance) complianceByHome.set(entry.careHomeId, { ...(complianceByHome.get(entry.careHomeId) ?? {}), [entry.status]: entry._count._all });
        const auditByHome = new Map(audits.map((entry) => [entry.careHomeId, entry._avg.score]));
        const ackByHome = new Map<string, Record<string, number>>();
        for (const entry of acknowledgements) if (entry.careHomeId) ackByHome.set(entry.careHomeId, { ...(ackByHome.get(entry.careHomeId) ?? {}), [entry.status]: entry._count._all });
        const actionsBy = toMap(actions);
        const incidentsBy = toMap(incidents);
        const risksBy = toMap(risks);
        const complaintsBy = toMap(complaints);
        const lateBy = toMap(lateComplaints);
        const safeguardingBy = toMap(safeguarding);

        const all = context.homes.map((home) => {
          const tally = complianceByHome.get(home.id) ?? {};
          const total = Object.values(tally).reduce((sum, count) => sum + count, 0) - (tally['NOT_APPLICABLE'] ?? 0);
          const complianceScore = can('compliance:view', home.id) && total ? percentOf(tally['COMPLIANT'] ?? 0, total) : null;
          const average = auditByHome.get(home.id);
          const auditAverage = can('audit:view', home.id) && average !== undefined && average !== null ? Math.round(average) : null;
          const overdueActions = can('correctiveAction:view', home.id) ? actionsBy.get(home.id) ?? 0 : null;
          const overdueComplaints = can('complaint:view', home.id) ? lateBy.get(home.id) ?? 0 : null;
          const highRisks = can('risk:view', home.id) ? risksBy.get(home.id) ?? 0 : null;
          const ack = ackByHome.get(home.id);
          const ackTotal = (ack?.['PENDING'] ?? 0) + (ack?.['ACKNOWLEDGED'] ?? 0);
          const homeTraining = training.filter((row) => row.careHomeId === home.id);
          return {
            careHome: home.name,
            region: home.regionName,
            complianceScore,
            auditAverage,
            overdueActions,
            openIncidents: can('incident:view', home.id) ? incidentsBy.get(home.id) ?? 0 : null,
            highRisks,
            openComplaints: can('complaint:view', home.id) ? complaintsBy.get(home.id) ?? 0 : null,
            overdueComplaints,
            // Safeguarding appears as a count and only for people who may read safeguarding in that home.
            openSafeguarding: can('safeguarding:view', home.id) ? safeguardingBy.get(home.id) ?? 0 : null,
            acknowledgement: can('document:view', home.id) && ackTotal ? percentOf(ack?.['ACKNOWLEDGED'] ?? 0, ackTotal) : null,
            training: can('workforce:view', home.id) && homeTraining.length ? trainingCompliancePercent(homeTraining.map((row) => row.status)) : null,
            needsAttention: yesNo((complianceScore !== null && complianceScore < COMPLIANCE_TARGET) || (overdueActions ?? 0) > 0 || (overdueComplaints ?? 0) > 0 || (highRisks ?? 0) > 0),
          };
        });
        // Weakest compliance first, so the homes that need help are at the top.
        all.sort((left, right) => (left.complianceScore ?? 101) - (right.complianceScore ?? 101) || left.careHome.localeCompare(right.careHome));
        const scored = all.filter((row) => row.complianceScore !== null);
        return {
          total: all.length,
          rows: all.slice(window.skip, window.skip + window.take),
          summary: [
            { label: 'Care homes', value: all.length },
            { label: 'Average compliance', value: scored.length ? `${Math.round(scored.reduce((sum, row) => sum + (row.complianceScore as number), 0) / scored.length)}%` : '—' },
            { label: 'Need attention', value: all.filter((row) => row.needsAttention === 'Yes').length },
            { label: 'Overdue actions', value: all.reduce((sum, row) => sum + (row.overdueActions ?? 0), 0) },
          ],
          note: `Open items are counted as of today. A dash means you do not have access to that figure for the home. A home needs attention when compliance is under ${COMPLIANCE_TARGET}% or it has overdue actions, overdue complaints or high risks.`,
        };
      },
    },
  ];
}

