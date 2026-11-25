import type { PrismaService } from '@growthplug-care/db';
import { AUDIT_STATUSES, RISK_LEVELS } from '@growthplug-care/shared-types';
import { dateOnly, enumValue, percentOf, rangeWhere } from '../helpers/report-filters.helper';
import { homeLookup, userNames } from '../helpers/report-lookup.helper';
import type { ReportDefinition } from '../interfaces/report-definition.interface';

export function createAuditReports(prisma: PrismaService): ReportDefinition[] {
  return [
    {
      key: 'audit-performance',
      title: 'Audit performance',
      description: 'Each audit with its auditor, score and pass or fail result, so you can see how homes are doing against the pass mark.',
      group: 'Audits',
      permission: 'audit:view',
      filters: ['regionId', 'careHomeId', 'startDate', 'endDate', 'category', 'status', 'ownerId'],
      dateBasis: 'due date',
      statusLabel: 'Status',
      statusOptions: [...AUDIT_STATUSES],
      categoryLabel: 'Template',
      ownerLabel: 'Auditor',
      columns: [
        { key: 'reference', label: 'Reference', kind: 'text' },
        { key: 'title', label: 'Audit', kind: 'text' },
        { key: 'template', label: 'Template', kind: 'text' },
        { key: 'careHome', label: 'Care home', kind: 'text' },
        { key: 'auditor', label: 'Auditor', kind: 'text' },
        { key: 'status', label: 'Status', kind: 'text' },
        { key: 'dueDate', label: 'Due', kind: 'date' },
        { key: 'submittedAt', label: 'Submitted', kind: 'date' },
        { key: 'score', label: 'Score', kind: 'percent' },
        { key: 'result', label: 'Result', kind: 'text' },
        { key: 'criticalFailures', label: 'Critical failures', kind: 'number' },
      ],
      async categories(context) {
        const rows = await prisma.auditTemplate.findMany({ where: { organisationId: context.organisationId }, select: { name: true }, distinct: ['name'], orderBy: { name: 'asc' } });
        return rows.map((row) => row.name);
      },
      async run(context, window) {
        const status = enumValue(context.filters.status, AUDIT_STATUSES, 'Status');
        const where = {
          organisationId: context.organisationId,
          careHomeId: { in: context.homeIds },
          ...(status ? { status } : {}),
          ...(context.filters.ownerId ? { auditorId: context.filters.ownerId } : {}),
          ...(context.filters.category ? { template: { name: context.filters.category } } : {}),
          ...rangeWhere('dueDate', context.range),
        };
        const [rows, total, scored, passed, failedCritical] = await Promise.all([
          prisma.audit.findMany({ where, include: { template: { select: { name: true } }, auditor: { select: { displayName: true } } }, orderBy: [{ dueDate: 'desc' }], skip: window.skip, take: window.take }),
          prisma.audit.count({ where }),
          prisma.audit.aggregate({ where: { ...where, score: { not: null } }, _avg: { score: true }, _count: { _all: true } }),
          prisma.audit.count({ where: { ...where, result: 'PASS' } }),
          prisma.audit.aggregate({ where, _sum: { criticalFailures: true } }),
        ]);
        const homes = homeLookup(context);
        return {
          total,
          rows: rows.map((row) => ({
            reference: row.reference,
            title: row.title,
            template: row.template.name,
            careHome: homes.get(row.careHomeId)?.name ?? null,
            auditor: row.auditor.displayName,
            status: row.status,
            dueDate: dateOnly(row.dueDate),
            submittedAt: dateOnly(row.submittedAt),
            score: row.score,
            result: row.result,
            criticalFailures: row.criticalFailures,
          })),
          summary: [
            { label: 'Audits', value: total },
            { label: 'Scored', value: scored._count._all },
            { label: 'Average score', value: scored._avg.score === null ? '—' : `${Math.round(scored._avg.score)}%` },
            { label: 'Pass rate', value: scored._count._all ? `${percentOf(passed, scored._count._all)}%` : '—' },
            { label: 'Critical failures', value: failedCritical._sum.criticalFailures ?? 0 },
          ],
        };
      },
    },
    {
      key: 'audit-findings',
      title: 'Audit findings',
      description: 'Every finding raised by audits, with its severity and the audit it came from. Useful for spotting repeat problems.',
      group: 'Audits',
      permission: 'audit:view',
      filters: ['regionId', 'careHomeId', 'startDate', 'endDate', 'status', 'ownerId'],
      dateBasis: 'date the finding was raised',
      statusLabel: 'Severity',
      statusOptions: [...RISK_LEVELS],
      categoryLabel: null,
      ownerLabel: 'Auditor',
      columns: [
        { key: 'reference', label: 'Finding', kind: 'text' },
        { key: 'title', label: 'Title', kind: 'text' },
        { key: 'severity', label: 'Severity', kind: 'text' },
        { key: 'careHome', label: 'Care home', kind: 'text' },
        { key: 'audit', label: 'Audit', kind: 'text' },
        { key: 'auditor', label: 'Auditor', kind: 'text' },
        { key: 'raisedAt', label: 'Raised', kind: 'date' },
        { key: 'actions', label: 'Actions raised', kind: 'number' },
      ],
      async run(context, window) {
        const severity = enumValue(context.filters.status, RISK_LEVELS, 'Severity');
        const where = {
          organisationId: context.organisationId,
          careHomeId: { in: context.homeIds },
          ...(severity ? { severity } : {}),
          ...(context.filters.ownerId ? { audit: { auditorId: context.filters.ownerId } } : {}),
          ...rangeWhere('createdAt', context.range),
        };
        const [rows, total, grouped] = await Promise.all([
          prisma.auditFinding.findMany({ where, include: { audit: { select: { reference: true, title: true, auditorId: true } } }, orderBy: [{ createdAt: 'desc' }], skip: window.skip, take: window.take }),
          prisma.auditFinding.count({ where }),
          prisma.auditFinding.groupBy({ by: ['severity'], where, _count: { _all: true } }),
        ]);
        const homes = homeLookup(context);
        const auditors = await userNames(prisma, context.organisationId, rows.map((row) => row.audit.auditorId));
        const actionCounts = rows.length
          ? await prisma.correctiveAction.groupBy({ by: ['sourceId'], where: { organisationId: context.organisationId, sourceType: 'AUDIT_FINDING', sourceId: { in: rows.map((row) => row.id) } }, _count: { _all: true } })
          : [];
        const raised = new Map(actionCounts.map((entry) => [entry.sourceId, entry._count._all]));
        const counts = Object.fromEntries(grouped.map((entry) => [entry.severity, entry._count._all]));
        return {
          total,
          rows: rows.map((row) => ({
            reference: row.reference,
            title: row.title,
            severity: row.severity,
            careHome: homes.get(row.careHomeId)?.name ?? null,
            audit: `${row.audit.reference} · ${row.audit.title}`,
            auditor: auditors.get(row.audit.auditorId) ?? null,
            raisedAt: dateOnly(row.createdAt),
            actions: raised.get(row.id) ?? 0,
          })),
          summary: [
            { label: 'Findings', value: total },
            { label: 'Critical', value: counts['CRITICAL'] ?? 0 },
            { label: 'High', value: counts['HIGH'] ?? 0 },
            { label: 'Medium', value: counts['MEDIUM'] ?? 0 },
            { label: 'Low', value: counts['LOW'] ?? 0 },
          ],
        };
      },
    },
  ];
}
