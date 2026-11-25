import type { PrismaService } from '@growthplug-care/db';
import { INCIDENT_STATUSES, RISK_LEVELS } from '@growthplug-care/shared-types';
import { TREND_DEFAULT_MONTHS } from '../constants/report.constants';
import { bucketByMonth, monthsBetween, topCategory } from '../helpers/incident-trend.helper';
import { dateOnly, enumValue, rangeWhere, yesNo } from '../helpers/report-filters.helper';
import { homeLookup, userNames } from '../helpers/report-lookup.helper';
import type { ReportContext, ReportDefinition } from '../interfaces/report-definition.interface';

const SEVERITIES = RISK_LEVELS as readonly string[];

export function createIncidentReports(prisma: PrismaService): ReportDefinition[] {
  const incidentWhere = (context: ReportContext) => ({
    organisationId: context.organisationId,
    careHomeId: { in: context.homeIds },
    ...(context.filters.category ? { category: { name: context.filters.category } } : {}),
    ...rangeWhere('incidentAt', context.range),
  });
  const categories = async (context: ReportContext) => {
    const rows = await prisma.incidentCategory.findMany({ where: { organisationId: context.organisationId, isActive: true }, select: { name: true }, orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }] });
    return rows.map((row) => row.name);
  };

  return [
    {
      key: 'incident-register',
      title: 'Incident register',
      description: 'Every incident, near miss, accident and hazard that was reported, with severity, status and who is investigating.',
      group: 'Incidents and risk',
      permission: 'incident:view',
      filters: ['regionId', 'careHomeId', 'startDate', 'endDate', 'category', 'status', 'ownerId'],
      dateBasis: 'date of the incident',
      statusLabel: 'Status',
      statusOptions: [...INCIDENT_STATUSES],
      categoryLabel: 'Category',
      ownerLabel: 'Investigator',
      columns: [
        { key: 'reference', label: 'Reference', kind: 'text' },
        { key: 'title', label: 'Incident', kind: 'text' },
        { key: 'kind', label: 'Type', kind: 'text' },
        { key: 'category', label: 'Category', kind: 'text' },
        { key: 'careHome', label: 'Care home', kind: 'text' },
        { key: 'severity', label: 'Severity', kind: 'text' },
        { key: 'status', label: 'Status', kind: 'text' },
        { key: 'incidentAt', label: 'Date', kind: 'date' },
        { key: 'investigator', label: 'Investigator', kind: 'text' },
        { key: 'escalated', label: 'Escalated', kind: 'text' },
      ],
      categories,
      async run(context, window) {
        const status = enumValue(context.filters.status, INCIDENT_STATUSES, 'Status');
        const where = { ...incidentWhere(context), ...(status ? { status } : {}), ...(context.filters.ownerId ? { investigatorId: context.filters.ownerId } : {}) };
        const [rows, total, grouped, escalated] = await Promise.all([
          prisma.incident.findMany({ where, include: { category: { select: { name: true } } }, orderBy: [{ incidentAt: 'desc' }], skip: window.skip, take: window.take }),
          prisma.incident.count({ where }),
          prisma.incident.groupBy({ by: ['severity'], where, _count: { _all: true } }),
          prisma.incident.count({ where: { ...where, escalatedAt: { not: null } } }),
        ]);
        const homes = homeLookup(context);
        const investigators = await userNames(prisma, context.organisationId, rows.map((row) => row.investigatorId));
        const counts = Object.fromEntries(grouped.map((entry) => [entry.severity, entry._count._all]));
        return {
          total,
          rows: rows.map((row) => ({
            reference: row.reference,
            title: row.title,
            kind: row.kind,
            category: row.category.name,
            careHome: homes.get(row.careHomeId)?.name ?? null,
            severity: row.severity,
            status: row.status,
            incidentAt: dateOnly(row.incidentAt),
            investigator: row.investigatorId ? investigators.get(row.investigatorId) ?? null : null,
            escalated: yesNo(!!row.escalatedAt),
          })),
          summary: [
            { label: 'Incidents', value: total },
            { label: 'Critical', value: counts['CRITICAL'] ?? 0 },
            { label: 'High', value: counts['HIGH'] ?? 0 },
            { label: 'Escalated', value: escalated },
          ],
        };
      },
    },
    {
      key: 'incident-trend',
      title: 'Incident trend',
      description: 'How many incidents were reported each month, split by severity, so you can see whether things are getting better or worse.',
      group: 'Incidents and risk',
      permission: 'incident:view',
      filters: ['regionId', 'careHomeId', 'startDate', 'endDate', 'category'],
      dateBasis: 'date of the incident (the last 12 months when no dates are chosen)',
      statusLabel: null,
      statusOptions: [],
      categoryLabel: 'Category',
      ownerLabel: null,
      columns: [
        { key: 'month', label: 'Month', kind: 'text' },
        { key: 'total', label: 'Incidents', kind: 'number' },
        ...SEVERITIES.map((level) => ({ key: level.toLowerCase(), label: level.charAt(0) + level.slice(1).toLowerCase(), kind: 'number' as const })),
        { key: 'topCategory', label: 'Most common category', kind: 'text' },
      ],
      categories,
      async run(context, window) {
        const end = context.range?.lt ? new Date(context.range.lt.getTime() - 1) : context.today;
        const start = context.range?.gte ?? new Date(Date.UTC(end.getUTCFullYear(), end.getUTCMonth() - (TREND_DEFAULT_MONTHS - 1), 1));
        const months = monthsBetween(start, end);
        const found = await prisma.incident.findMany({
          where: { ...incidentWhere({ ...context, range: null }), incidentAt: { gte: new Date(Date.UTC(start.getUTCFullYear(), start.getUTCMonth(), 1)), lt: new Date(Date.UTC(end.getUTCFullYear(), end.getUTCMonth() + 1, 1)) } },
          select: { incidentAt: true, severity: true, category: { select: { name: true } } },
        });
        const buckets = bucketByMonth(found.map((row) => ({ at: row.incidentAt, severity: row.severity, category: row.category.name })), months, SEVERITIES);
        const all = buckets.map((bucket) => ({
          month: bucket.month,
          total: bucket.total,
          ...Object.fromEntries(SEVERITIES.map((level) => [level.toLowerCase(), bucket.bySeverity[level] ?? 0])),
          topCategory: topCategory(bucket),
        }));
        const busiest = [...buckets].sort((left, right) => right.total - left.total)[0];
        return {
          total: all.length,
          rows: all.slice(window.skip, window.skip + window.take),
          summary: [
            { label: 'Incidents in period', value: found.length },
            { label: 'Average per month', value: months.length ? Math.round((found.length / months.length) * 10) / 10 : 0 },
            { label: 'Busiest month', value: busiest?.total ? `${busiest.month} (${busiest.total})` : '—' },
            { label: 'Critical', value: buckets.reduce((sum, bucket) => sum + (bucket.bySeverity['CRITICAL'] ?? 0), 0) },
          ],
        };
      },
    },
  ];
}
