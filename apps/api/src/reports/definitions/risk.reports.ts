import type { PrismaService } from '@growthplug-care/db';
import { DEFAULT_RISK_SCORING_MODEL, RISK_CATEGORIES, RISK_STATUSES, riskBandFor, type RiskBandThresholds } from '@growthplug-care/shared-types';
import { dateOnly, enumValue, rangeWhere, yesNo } from '../helpers/report-filters.helper';
import { homeLookup, userNames } from '../helpers/report-lookup.helper';
import type { ReportDefinition } from '../interfaces/report-definition.interface';

const OPEN_STATUSES = ['OPEN', 'MITIGATING'] as const;

export function createRiskReports(prisma: PrismaService): ReportDefinition[] {
  /** The organisation's band limits, or the standard 5 x 5 ones until it saves its own. */
  async function thresholdsFor(organisationId: string): Promise<RiskBandThresholds> {
    const model = await prisma.riskScoringModel.findUnique({ where: { organisationId }, select: { bandThresholds: true } });
    return (model?.bandThresholds as unknown as RiskBandThresholds | undefined) ?? DEFAULT_RISK_SCORING_MODEL.bandThresholds;
  }
  return [
    {
      key: 'risk-register',
      title: 'Risk register',
      description: 'Every risk with its score before and after controls, its owner and when it is next due for review. Highest residual risk first.',
      group: 'Incidents and risk',
      permission: 'risk:view',
      filters: ['regionId', 'careHomeId', 'startDate', 'endDate', 'category', 'status', 'ownerId'],
      dateBasis: 'next review date',
      statusLabel: 'Status',
      statusOptions: [...RISK_STATUSES],
      categoryLabel: 'Category',
      ownerLabel: 'Risk owner',
      columns: [
        { key: 'reference', label: 'Reference', kind: 'text' },
        { key: 'title', label: 'Risk', kind: 'text' },
        { key: 'category', label: 'Category', kind: 'text' },
        { key: 'careHome', label: 'Care home', kind: 'text' },
        { key: 'owner', label: 'Owner', kind: 'text' },
        { key: 'inherentScore', label: 'Inherent score', kind: 'number' },
        { key: 'residualScore', label: 'Residual score', kind: 'number' },
        { key: 'band', label: 'Residual band', kind: 'text' },
        { key: 'status', label: 'Status', kind: 'text' },
        { key: 'reviewDate', label: 'Review due', kind: 'date' },
        { key: 'reviewOverdue', label: 'Review overdue', kind: 'text' },
      ],
      categories: async () => [...RISK_CATEGORIES],
      async run(context, window) {
        const status = enumValue(context.filters.status, RISK_STATUSES, 'Status');
        const where = {
          organisationId: context.organisationId,
          careHomeId: { in: context.homeIds },
          ...(status ? { status } : {}),
          ...(context.filters.category ? { category: context.filters.category } : {}),
          ...(context.filters.ownerId ? { ownerId: context.filters.ownerId } : {}),
          ...rangeWhere('reviewDate', context.range),
        };
        const thresholds = await thresholdsFor(context.organisationId);
        const [rows, total, open, overdue, averages] = await Promise.all([
          prisma.risk.findMany({ where, orderBy: [{ residualScore: 'desc' }, { reviewDate: 'asc' }], skip: window.skip, take: window.take }),
          prisma.risk.count({ where }),
          prisma.risk.findMany({ where: { ...where, status: { in: [...OPEN_STATUSES] } }, select: { residualScore: true } }),
          prisma.risk.count({ where: { AND: [where, { status: { in: [...OPEN_STATUSES, 'ACCEPTED'] as never[] }, reviewDate: { lt: context.today } }] } }),
          prisma.risk.aggregate({ where: { ...where, status: { in: [...OPEN_STATUSES] } }, _avg: { residualScore: true } }),
        ]);
        const homes = homeLookup(context);
        const owners = await userNames(prisma, context.organisationId, rows.map((row) => row.ownerId));
        const bands = open.map((row) => riskBandFor(row.residualScore, thresholds));
        return {
          total,
          rows: rows.map((row) => ({
            reference: row.reference,
            title: row.title,
            category: row.category,
            careHome: homes.get(row.careHomeId)?.name ?? null,
            owner: owners.get(row.ownerId) ?? null,
            inherentScore: row.inherentScore,
            residualScore: row.residualScore,
            band: riskBandFor(row.residualScore, thresholds),
            status: row.status,
            reviewDate: dateOnly(row.reviewDate),
            reviewOverdue: yesNo(row.status !== 'CLOSED' && row.reviewDate < context.today),
          })),
          summary: [
            { label: 'Risks', value: total },
            { label: 'Open', value: open.length },
            { label: 'Critical (open)', value: bands.filter((band) => band === 'CRITICAL').length },
            { label: 'High (open)', value: bands.filter((band) => band === 'HIGH').length },
            { label: 'Reviews overdue', value: overdue },
            { label: 'Average residual score', value: averages._avg.residualScore === null ? '—' : Math.round(averages._avg.residualScore * 10) / 10 },
          ],
          note: 'Bands use your organisation’s current scoring model.',
        };
      },
    },
  ];
}
