import type { PrismaService } from '@growthplug-care/db';
import { COMPLAINT_CATEGORIES, COMPLAINT_STATUSES } from '@growthplug-care/shared-types';
import { dateOnly, enumValue, rangeWhere, yesNo } from '../helpers/report-filters.helper';
import { homeLookup, userNames } from '../helpers/report-lookup.helper';
import type { ReportDefinition } from '../interfaces/report-definition.interface';

const SETTLED = ['RESOLVED', 'CLOSED'];

export function createComplaintReports(prisma: PrismaService): ReportDefinition[] {
  return [
    {
      key: 'complaints',
      title: 'Complaints',
      description: 'Every complaint with its handler, deadlines and outcome. Complainant names are included because you can view complaints in these homes.',
      group: 'Complaints',
      permission: 'complaint:view',
      filters: ['regionId', 'careHomeId', 'startDate', 'endDate', 'category', 'status', 'ownerId'],
      dateBasis: 'date received',
      statusLabel: 'Status',
      statusOptions: [...COMPLAINT_STATUSES],
      categoryLabel: 'Category',
      ownerLabel: 'Handler',
      columns: [
        { key: 'reference', label: 'Reference', kind: 'text' },
        { key: 'category', label: 'Category', kind: 'text' },
        { key: 'complainant', label: 'Complainant', kind: 'text' },
        { key: 'careHome', label: 'Care home', kind: 'text' },
        { key: 'receivedAt', label: 'Received', kind: 'date' },
        { key: 'handler', label: 'Handler', kind: 'text' },
        { key: 'status', label: 'Status', kind: 'text' },
        { key: 'acknowledgedAt', label: 'Acknowledged', kind: 'date' },
        { key: 'responseDeadline', label: 'Response due', kind: 'date' },
        { key: 'overdue', label: 'Overdue', kind: 'text' },
        { key: 'outcome', label: 'Outcome', kind: 'text' },
        { key: 'reopenCount', label: 'Times reopened', kind: 'number' },
      ],
      categories: async () => [...COMPLAINT_CATEGORIES],
      async run(context, window) {
        const status = enumValue(context.filters.status, COMPLAINT_STATUSES, 'Status');
        const where = {
          organisationId: context.organisationId,
          careHomeId: { in: context.homeIds },
          ...(status ? { status } : {}),
          ...(context.filters.category ? { category: context.filters.category } : {}),
          ...(context.filters.ownerId ? { handlerId: context.filters.ownerId } : {}),
          ...rangeWhere('receivedAt', context.range),
        };
        const [rows, total, open, overdueResponse, reopened] = await Promise.all([
          prisma.complaint.findMany({ where, orderBy: [{ receivedAt: 'desc' }], skip: window.skip, take: window.take }),
          prisma.complaint.count({ where }),
          prisma.complaint.count({ where: { ...where, status: { notIn: SETTLED as never[] } } }),
          prisma.complaint.count({ where: { AND: [where, { status: { notIn: SETTLED as never[] }, responseSentAt: null, responseDeadline: { lt: context.today } }] } }),
          prisma.complaint.count({ where: { ...where, reopenCount: { gt: 0 } } }),
        ]);
        const homes = homeLookup(context);
        const handlers = await userNames(prisma, context.organisationId, rows.map((row) => row.handlerId));
        return {
          total,
          rows: rows.map((row) => ({
            reference: row.reference,
            category: row.category,
            complainant: row.complainantName,
            careHome: homes.get(row.careHomeId)?.name ?? null,
            receivedAt: dateOnly(row.receivedAt),
            handler: row.handlerId ? handlers.get(row.handlerId) ?? null : null,
            status: row.status,
            acknowledgedAt: dateOnly(row.acknowledgedAt),
            responseDeadline: dateOnly(row.responseDeadline),
            overdue: yesNo(!SETTLED.includes(row.status) && !row.responseSentAt && row.responseDeadline < context.today),
            outcome: row.outcome,
            reopenCount: row.reopenCount,
          })),
          summary: [
            { label: 'Complaints', value: total },
            { label: 'Still open', value: open },
            { label: 'Response overdue', value: overdueResponse },
            { label: 'Reopened', value: reopened },
          ],
        };
      },
    },
  ];
}
