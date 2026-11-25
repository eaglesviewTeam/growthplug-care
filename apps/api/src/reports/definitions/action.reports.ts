import type { PrismaService } from '@growthplug-care/db';
import { CORRECTIVE_ACTION_SOURCES, CORRECTIVE_ACTION_STATUSES, WORKABLE_ACTION_STATUSES } from '@growthplug-care/shared-types';
import { dateOnly, enumValue, rangeWhere, yesNo } from '../helpers/report-filters.helper';
import { homeLookup, userNames } from '../helpers/report-lookup.helper';
import type { ReportContext, ReportDefinition } from '../interfaces/report-definition.interface';

const DAY_MS = 86_400_000;
const SOURCE_LABELS: Record<string, string> = {
  AUDIT_FINDING: 'Audit finding',
  COMPLIANCE_REVIEW: 'Compliance review',
  INCIDENT: 'Incident',
  SAFEGUARDING: 'Safeguarding',
  RISK: 'Risk',
  COMPLAINT: 'Complaint',
  MANUAL: 'Raised by hand',
};
const SOURCE_BY_LABEL = Object.fromEntries(Object.entries(SOURCE_LABELS).map(([key, label]) => [label, key]));

const columns: ReportDefinition['columns'] = [
  { key: 'reference', label: 'Reference', kind: 'text' },
  { key: 'title', label: 'Action', kind: 'text' },
  { key: 'careHome', label: 'Care home', kind: 'text' },
  { key: 'source', label: 'Raised from', kind: 'text' },
  { key: 'priority', label: 'Priority', kind: 'text' },
  { key: 'owner', label: 'Owner', kind: 'text' },
  { key: 'dueDate', label: 'Due', kind: 'date' },
  { key: 'status', label: 'Status', kind: 'text' },
  { key: 'progress', label: 'Progress', kind: 'percent' },
  { key: 'daysOverdue', label: 'Days overdue', kind: 'number' },
];

export function createActionReports(prisma: PrismaService): ReportDefinition[] {
  /** Shared by the full register and the overdue-only view. */
  async function runActions(context: ReportContext, window: { skip: number; take: number }, overdueOnly: boolean) {
    const status = enumValue(context.filters.status, CORRECTIVE_ACTION_STATUSES, 'Status');
    const sourceType = context.filters.category ? SOURCE_BY_LABEL[context.filters.category] : undefined;
    const base = {
      organisationId: context.organisationId,
      careHomeId: { in: context.homeIds },
      ...(context.filters.ownerId ? { ownerId: context.filters.ownerId } : {}),
      ...(sourceType ? { sourceType: sourceType as never } : {}),
      ...(context.filters.category && !sourceType ? { sourceType: '__none__' as never } : {}),
      ...rangeWhere(overdueOnly ? 'dueDate' : 'raisedAt', context.range),
    };
    const workable = WORKABLE_ACTION_STATUSES as string[];
    const where = overdueOnly
      ? { AND: [base, { status: { in: (status ? workable.filter((entry) => entry === status) : workable) as never[] }, dueDate: { lt: context.today } }] }
      : { ...base, ...(status ? { status } : {}) };
    const [rows, total, grouped, overdue] = await Promise.all([
      prisma.correctiveAction.findMany({ where, orderBy: overdueOnly ? [{ dueDate: 'asc' }] : [{ raisedAt: 'desc' }], skip: window.skip, take: window.take }),
      prisma.correctiveAction.count({ where }),
      prisma.correctiveAction.groupBy({ by: ['status'], where, _count: { _all: true } }),
      overdueOnly ? Promise.resolve(0) : prisma.correctiveAction.count({ where: { AND: [where, { status: { in: workable as never[] }, dueDate: { lt: context.today } }] } }),
    ]);
    const homes = homeLookup(context);
    const owners = await userNames(prisma, context.organisationId, rows.map((row) => row.ownerId));
    const counts = Object.fromEntries(grouped.map((entry) => [entry.status, entry._count._all]));
    const mapped = rows.map((row) => {
      const isOverdue = workable.includes(row.status) && row.dueDate < context.today;
      return {
        reference: row.reference,
        title: row.title,
        careHome: homes.get(row.careHomeId)?.name ?? null,
        source: SOURCE_LABELS[row.sourceType] ?? row.sourceType,
        priority: row.priority,
        owner: row.ownerId ? owners.get(row.ownerId) ?? null : 'Not assigned',
        dueDate: dateOnly(row.dueDate),
        status: row.status,
        progress: row.progress,
        daysOverdue: isOverdue ? Math.max(1, Math.floor((context.today.getTime() - row.dueDate.getTime()) / DAY_MS)) : 0,
        overdue: yesNo(isOverdue),
      };
    });
    const summary = overdueOnly
      ? [
          { label: 'Overdue actions', value: total },
          { label: 'Not assigned', value: rows.filter((row) => !row.ownerId).length },
        ]
      : [
          { label: 'Actions', value: total },
          { label: 'Open', value: workable.reduce((sum, entry) => sum + (counts[entry] ?? 0), 0) + (counts['SUBMITTED'] ?? 0) },
          { label: 'Overdue', value: overdue },
          { label: 'Waiting for verification', value: counts['SUBMITTED'] ?? 0 },
          { label: 'Closed', value: (counts['CLOSED'] ?? 0) + (counts['VERIFIED'] ?? 0) },
        ];
    return { total, rows: mapped, summary };
  }

  const sourceOptions = CORRECTIVE_ACTION_SOURCES.map((entry) => SOURCE_LABELS[entry]);
  return [
    {
      key: 'corrective-actions',
      title: 'Corrective actions',
      description: 'All corrective actions with where they came from, who owns them and how far along they are.',
      group: 'Actions',
      permission: 'correctiveAction:view',
      filters: ['regionId', 'careHomeId', 'startDate', 'endDate', 'category', 'status', 'ownerId'],
      dateBasis: 'date raised',
      statusLabel: 'Status',
      statusOptions: [...CORRECTIVE_ACTION_STATUSES],
      categoryLabel: 'Raised from',
      ownerLabel: 'Owner',
      columns,
      categories: async () => sourceOptions,
      run: (context, window) => runActions(context, window, false),
    },
    {
      key: 'overdue-actions',
      title: 'Overdue actions',
      description: 'Actions past their due date that still need work, longest overdue first.',
      group: 'Actions',
      permission: 'correctiveAction:view',
      filters: ['regionId', 'careHomeId', 'startDate', 'endDate', 'category', 'ownerId'],
      dateBasis: 'due date',
      statusLabel: null,
      statusOptions: [],
      categoryLabel: 'Raised from',
      ownerLabel: 'Owner',
      columns: columns.filter((column) => column.key !== 'progress'),
      categories: async () => sourceOptions,
      run: (context, window) => runActions(context, window, true),
    },
  ];
}
