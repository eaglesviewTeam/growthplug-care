import type { PrismaService } from '@growthplug-care/db';
import { TIMESHEET_STATUS_LABELS, formatMinutes } from '@growthplug-care/shared-types';
import { dateOnly } from '../helpers/report-filters.helper';
import { homeLookup } from '../helpers/report-lookup.helper';
import { dateColumn, departmentNames, hoursOf, numberColumn, staffNames, textColumn, timesheetWhere } from '../helpers/rota-report.helper';
import type { ReportContext, ReportDefinition, ReportPageWindow } from '../interfaces/report-definition.interface';

const COMMON = {
  group: 'Schedules and timesheets' as const,
  filters: ['regionId', 'careHomeId', 'startDate', 'endDate', 'category', 'ownerId'] as ReportDefinition['filters'],
  statusLabel: null,
  statusOptions: [],
  categoryLabel: 'Department',
  ownerLabel: 'Employee',
  dateBasis: 'working date',
};
const BASE_COLUMNS = [dateColumn('date', 'Date'), textColumn('careHome', 'Care home'), textColumn('employee', 'Employee')];
const clock = (value: Date | null) => (value ? value.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', timeZone: 'Europe/London' }) : '');
const SOURCE_NOTE = 'Figures come from timesheets. Use "Update from schedule" on the timesheets page to bring recent shifts in.';
/** The cost report adds up per person in memory, so the sheets read for it are bounded. */
const COST_ROW_CAP = 50_000;

/** Reports on what was worked and what is payable. */
export function createTimesheetReports(prisma: PrismaService): ReportDefinition[] {
  const categories = (context: ReportContext) => departmentNames(prisma, context);

  async function load(context: ReportContext, window: ReportPageWindow, narrow: object) {
    const where = { ...(await timesheetWhere(prisma, context)), ...narrow };
    const [rows, total, sums] = await Promise.all([
      prisma.timesheet.findMany({ where, orderBy: [{ workDate: 'asc' }, { userId: 'asc' }], skip: window.skip, take: window.take }),
      prisma.timesheet.count({ where }),
      prisma.timesheet.aggregate({ where, _sum: { scheduledMinutes: true, actualMinutes: true, payableMinutes: true, approvedOvertimeMinutes: true } }),
    ]);
    const homes = homeLookup(context);
    const names = await staffNames(prisma, context, rows.map((row) => row.userId));
    const mapped = rows.map((row) => ({
      date: dateOnly(row.workDate), careHome: homes.get(row.careHomeId)?.name ?? '', employee: names.get(row.userId) ?? 'Unknown', in: clock(row.clockInAt), out: clock(row.clockOutAt), breaks: row.breakMinutes,
      scheduled: hoursOf(row.scheduledMinutes), actual: hoursOf(row.actualMinutes), variance: hoursOf(row.actualMinutes - row.scheduledMinutes), payable: hoursOf(row.payableMinutes),
      extra: hoursOf(row.extraMinutes), overtime: hoursOf(row.approvedOvertimeMinutes), overtimeStatus: row.overtimeStatus.toLowerCase(), absent: row.isAbsent ? 'Yes' : 'No', status: TIMESHEET_STATUS_LABELS[row.status],
    }));
    return { rows: mapped, total, sums: sums._sum };
  }

  const total = (minutes: number | null) => formatMinutes(minutes ?? 0);

  return [
    {
      ...COMMON, key: 'attendance-register', title: 'Attendance register', description: 'Clock-in, clock-out and breaks for each shift worked or missed.', permission: 'timesheet:view',
      columns: [...BASE_COLUMNS, textColumn('in', 'In'), textColumn('out', 'Out'), numberColumn('breaks', 'Break minutes'), numberColumn('actual', 'Actual hours'), textColumn('absent', 'Absent')],
      categories,
      async run(context, window) {
        const result = await load(context, window, {});
        return { rows: result.rows, total: result.total, summary: [{ label: 'Actual hours', value: total(result.sums.actualMinutes) }], note: SOURCE_NOTE };
      },
    },
    {
      ...COMMON, key: 'scheduled-actual-hours', title: 'Scheduled and actual hours', description: 'Planned, actual and payable hours side by side, with the difference.', permission: 'timesheet:view',
      columns: [...BASE_COLUMNS, numberColumn('scheduled', 'Scheduled'), numberColumn('actual', 'Actual'), numberColumn('variance', 'Difference'), numberColumn('payable', 'Payable'), textColumn('status', 'Status')],
      categories,
      async run(context, window) {
        const result = await load(context, window, {});
        return { rows: result.rows, total: result.total, summary: [{ label: 'Scheduled', value: total(result.sums.scheduledMinutes) }, { label: 'Actual', value: total(result.sums.actualMinutes) }, { label: 'Payable', value: total(result.sums.payableMinutes) }], note: SOURCE_NOTE };
      },
    },
    {
      ...COMMON, key: 'overtime', title: 'Overtime', description: 'Time worked beyond the plan, and what was approved.', permission: 'timesheet:view',
      columns: [...BASE_COLUMNS, numberColumn('extra', 'Extra hours'), numberColumn('overtime', 'Approved overtime hours'), textColumn('overtimeStatus', 'Decision'), textColumn('status', 'Timesheet')],
      categories,
      async run(context, window) {
        const result = await load(context, window, { extraMinutes: { gt: 0 } });
        return { rows: result.rows, total: result.total, summary: [{ label: 'Approved overtime', value: total(result.sums.approvedOvertimeMinutes) }], note: SOURCE_NOTE };
      },
    },
    {
      ...COMMON, key: 'approved-timesheets', title: 'Approved timesheets', description: 'Timesheets that have been approved, ready for or already sent to payroll.', permission: 'timesheet:view',
      columns: [...BASE_COLUMNS, numberColumn('scheduled', 'Scheduled'), numberColumn('actual', 'Actual'), numberColumn('payable', 'Payable'), numberColumn('overtime', 'Overtime')],
      categories,
      async run(context, window) {
        const result = await load(context, window, { status: 'APPROVED' });
        return { rows: result.rows, total: result.total, summary: [{ label: 'Payable', value: total(result.sums.payableMinutes) }, { label: 'Overtime', value: total(result.sums.approvedOvertimeMinutes) }] };
      },
    },
    {
      ...COMMON, key: 'workforce-cost', title: 'Workforce cost', description: 'Estimated cost of approved hours for each employee, including overtime at its category rate.', permission: 'timesheet:export',
      columns: [textColumn('employee', 'Employee'), textColumn('careHome', 'Care home'), numberColumn('payable', 'Payable hours'), numberColumn('overtime', 'Overtime hours'), numberColumn('rate', 'Hourly rate'), numberColumn('cost', 'Estimated cost'), numberColumn('overtimeCost', 'Of which overtime')],
      categories,
      async run(context, window) {
        const sheets = await prisma.timesheet.findMany({ where: { ...(await timesheetWhere(prisma, context)), status: 'APPROVED' }, take: COST_ROW_CAP });
        const [contracts, overtimeCategories, names] = await Promise.all([
          prisma.staffContract.findMany({ where: { organisationId: context.organisationId, userId: { in: sheets.map((row) => row.userId) } } }),
          prisma.overtimeCategory.findMany({ where: { organisationId: context.organisationId, careHomeId: { in: context.homeIds } } }),
          staffNames(prisma, context, sheets.map((row) => row.userId)),
        ]);
        const rates = new Map(contracts.map((row) => [row.userId, row.hourlyRate]));
        const multipliers = new Map(overtimeCategories.map((row) => [row.id, row.multiplier]));
        const homes = homeLookup(context);
        const groups = new Map<string, { userId: string; careHomeId: string; payable: number; overtime: number; weighted: number }>();
        for (const sheet of sheets) {
          const key = `${sheet.userId}|${sheet.careHomeId}`;
          const group = groups.get(key) ?? { userId: sheet.userId, careHomeId: sheet.careHomeId, payable: 0, overtime: 0, weighted: 0 };
          group.payable += sheet.payableMinutes;
          group.overtime += sheet.approvedOvertimeMinutes;
          group.weighted += sheet.approvedOvertimeMinutes * (sheet.overtimeCategoryId ? multipliers.get(sheet.overtimeCategoryId) ?? 1 : 1);
          groups.set(key, group);
        }
        const money = (value: number) => Math.round(value * 100) / 100;
        const rows = [...groups.values()].map((group) => {
          const rate = rates.get(group.userId) ?? null;
          return {
            employee: names.get(group.userId) ?? 'Unknown', careHome: homes.get(group.careHomeId)?.name ?? '', payable: hoursOf(group.payable), overtime: hoursOf(group.overtime), rate,
            cost: rate === null ? null : money(((group.payable - group.overtime + group.weighted) / 60) * rate), overtimeCost: rate === null ? null : money((group.weighted / 60) * rate),
          };
        }).sort((a, b) => a.employee.localeCompare(b.employee));
        const sum = (pick: (row: (typeof rows)[number]) => number | null) => money(rows.reduce((running, row) => running + (pick(row) ?? 0), 0));
        return {
          rows: rows.slice(window.skip, window.skip + window.take),
          total: rows.length,
          summary: [{ label: 'Estimated cost', value: sum((row) => row.cost) }, { label: 'Of which overtime', value: sum((row) => row.overtimeCost) }, { label: 'People without a rate', value: rows.filter((row) => row.rate === null).length }],
          note: 'An estimate from approved hours and the rates held in Pay setup. It is not a payroll calculation and excludes on-costs.',
        };
      },
    },
  ];
}
