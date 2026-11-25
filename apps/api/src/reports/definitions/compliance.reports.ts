import type { PrismaService } from '@growthplug-care/db';
import { COMPLIANCE_STATUSES } from '@growthplug-care/shared-types';
import { dateOnly, enumValue, percentOf, rangeWhere, yesNo } from '../helpers/report-filters.helper';
import { homeLookup, userNames } from '../helpers/report-lookup.helper';
import type { ReportDefinition } from '../interfaces/report-definition.interface';

export function createComplianceReports(prisma: PrismaService): ReportDefinition[] {
  return [
    {
      key: 'compliance-status',
      title: 'Compliance status',
      description: 'Every compliance requirement for each home, its current status, owner and when it is next due for review.',
      group: 'Compliance',
      permission: 'compliance:view',
      filters: ['regionId', 'careHomeId', 'startDate', 'endDate', 'category', 'status', 'ownerId'],
      dateBasis: 'next review date',
      statusLabel: 'Status',
      statusOptions: [...COMPLIANCE_STATUSES],
      categoryLabel: 'Category',
      ownerLabel: 'Owner',
      columns: [
        { key: 'reference', label: 'Reference', kind: 'text' },
        { key: 'requirement', label: 'Requirement', kind: 'text' },
        { key: 'category', label: 'Category', kind: 'text' },
        { key: 'careHome', label: 'Care home', kind: 'text' },
        { key: 'region', label: 'Region', kind: 'text' },
        { key: 'status', label: 'Status', kind: 'text' },
        { key: 'owner', label: 'Owner', kind: 'text' },
        { key: 'lastReviewed', label: 'Last reviewed', kind: 'date' },
        { key: 'nextReview', label: 'Next review', kind: 'date' },
        { key: 'overdue', label: 'Overdue', kind: 'text' },
      ],
      async categories(context) {
        const rows = await prisma.complianceCategory.findMany({ where: { organisationId: context.organisationId, isActive: true }, select: { name: true }, orderBy: { name: 'asc' } });
        return rows.map((row) => row.name);
      },
      async run(context, window) {
        const status = enumValue(context.filters.status, COMPLIANCE_STATUSES, 'Status');
        const where = {
          organisationId: context.organisationId,
          careHomeId: { in: context.homeIds },
          ...(status ? { status } : {}),
          ...(context.filters.ownerId ? { ownerId: context.filters.ownerId } : {}),
          ...(context.filters.category ? { requirement: { category: { name: context.filters.category } } } : {}),
          ...rangeWhere('nextReviewDate', context.range),
        };
        const [rows, total, grouped, overdue] = await Promise.all([
          prisma.complianceAssignment.findMany({
            where,
            include: { requirement: { select: { reference: true, title: true, category: { select: { name: true } } } } },
            orderBy: [{ careHomeId: 'asc' }, { requirement: { reference: 'asc' } }],
            skip: window.skip,
            take: window.take,
          }),
          prisma.complianceAssignment.count({ where }),
          prisma.complianceAssignment.groupBy({ by: ['status'], where, _count: { _all: true } }),
          prisma.complianceAssignment.count({ where: { AND: [where, { status: { not: 'NOT_APPLICABLE' }, nextReviewDate: { lt: context.today } }] } }),
        ]);
        const homes = homeLookup(context);
        const owners = await userNames(prisma, context.organisationId, rows.map((row) => row.ownerId));
        const counts = Object.fromEntries(grouped.map((entry) => [entry.status, entry._count._all]));
        const applicable = total - (counts['NOT_APPLICABLE'] ?? 0);
        return {
          total,
          rows: rows.map((row) => ({
            reference: row.requirement.reference,
            requirement: row.requirement.title,
            category: row.requirement.category.name,
            careHome: homes.get(row.careHomeId)?.name ?? null,
            region: homes.get(row.careHomeId)?.regionName ?? null,
            status: row.status,
            owner: row.ownerId ? owners.get(row.ownerId) ?? null : null,
            lastReviewed: dateOnly(row.lastReviewedAt),
            nextReview: dateOnly(row.nextReviewDate),
            overdue: yesNo(row.status !== 'NOT_APPLICABLE' && !!row.nextReviewDate && row.nextReviewDate < context.today),
          })),
          summary: [
            { label: 'Requirements', value: total },
            { label: 'Compliance score', value: `${percentOf(counts['COMPLIANT'] ?? 0, applicable)}%` },
            { label: 'Compliant', value: counts['COMPLIANT'] ?? 0 },
            { label: 'Partly or not compliant', value: (counts['PARTIALLY_COMPLIANT'] ?? 0) + (counts['NON_COMPLIANT'] ?? 0) },
            { label: 'Not assessed', value: counts['NOT_ASSESSED'] ?? 0 },
            { label: 'Overdue reviews', value: overdue },
          ],
          note: 'Score is compliant requirements divided by applicable ones; not applicable is left out and not assessed counts against it.',
        };
      },
    },
  ];
}
