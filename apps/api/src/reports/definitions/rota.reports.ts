import type { PrismaService } from '@growthplug-care/db';
import { ABSENCE_TYPE_LABELS, ROTA_SHIFT_STATUS_LABELS, ROTA_SHIFT_TYPE_LABELS, type AbsenceType, type RotaShiftType } from '@growthplug-care/shared-types';
import { dateOnly, percentOf, rangeWhere } from '../helpers/report-filters.helper';
import { homeLookup } from '../helpers/report-lookup.helper';
import { dateColumn, departmentNames, numberColumn, shiftWhere, staffNames, textColumn } from '../helpers/rota-report.helper';
import type { ReportContext, ReportDefinition, ReportPageWindow } from '../interfaces/report-definition.interface';

const COMMON = {
  group: 'Schedules and timesheets' as const,
  filters: ['regionId', 'careHomeId', 'startDate', 'endDate', 'category', 'ownerId'] as ReportDefinition['filters'],
  statusLabel: null,
  statusOptions: [],
  categoryLabel: 'Department',
  ownerLabel: 'Employee',
};
const typeLabel = (value: string) => ROTA_SHIFT_TYPE_LABELS[value as RotaShiftType] ?? value;
/** Coverage is worked out in memory, so the shifts read for it are bounded. */
const COVERAGE_SHIFT_CAP = 20_000;

/** Reports on who was rostered, who was absent and where there were gaps. */
export function createRotaReports(prisma: PrismaService): ReportDefinition[] {
  const categories = (context: ReportContext) => departmentNames(prisma, context);

  async function runShifts(context: ReportContext, window: ReportPageWindow, unfilledOnly: boolean) {
    const { where: base, departments } = await shiftWhere(prisma, context);
    const where = { ...base, status: { not: 'CANCELLED' as const }, ...(unfilledOnly ? { userId: null } : {}) };
    const [rows, total, unfilled] = await Promise.all([
      prisma.rotaShift.findMany({ where, orderBy: [{ startAt: 'asc' }], skip: window.skip, take: window.take }),
      prisma.rotaShift.count({ where }),
      prisma.rotaShift.count({ where: { AND: [where, { userId: null }] } }),
    ]);
    const homes = homeLookup(context);
    const names = await staffNames(prisma, context, rows.map((row) => row.userId));
    return {
      rows: rows.map((row) => ({ date: dateOnly(row.shiftDate), careHome: homes.get(row.careHomeId)?.name ?? '', department: row.departmentId ? departments.names.get(row.departmentId) ?? '' : '', shift: typeLabel(row.shiftType), times: `${row.startTime}–${row.endTime}`, employee: row.userId ? names.get(row.userId) ?? 'Unknown' : 'Unfilled', status: ROTA_SHIFT_STATUS_LABELS[row.status], skills: row.requiredSkills.join(', ') })),
      total,
      summary: unfilledOnly ? [{ label: 'Unfilled shifts', value: total }] : [{ label: 'Shifts', value: total }, { label: 'Unfilled', value: unfilled }, { label: 'Filled', value: `${percentOf(total - unfilled, total)}%` }],
    };
  }

  const shiftColumns = [dateColumn('date', 'Date'), textColumn('careHome', 'Care home'), textColumn('department', 'Department'), textColumn('shift', 'Shift'), textColumn('times', 'Times'), textColumn('employee', 'Employee'), textColumn('status', 'Status'), textColumn('skills', 'Required skills')];

  return [
    { ...COMMON, key: 'staff-rota', title: 'Staff schedule', description: 'The daily or weekly schedule: every shift that is not cancelled, and who has it.', permission: 'rota:view', dateBasis: 'shift date', columns: shiftColumns, categories, run: (context, window) => runShifts(context, window, false) },
    { ...COMMON, key: 'unfilled-shifts', title: 'Unfilled shifts', description: 'Shifts nobody is rostered on.', permission: 'rota:view', dateBasis: 'shift date', columns: shiftColumns, categories, run: (context, window) => runShifts(context, window, true) },
    {
      ...COMMON,
      key: 'staffing-coverage',
      title: 'Staffing coverage',
      description: 'Rostered shifts against the number filled, for each day, home and shift type.',
      permission: 'rota:view',
      dateBasis: 'shift date',
      columns: [dateColumn('date', 'Date'), textColumn('careHome', 'Care home'), textColumn('shift', 'Shift'), numberColumn('shifts', 'Shifts'), numberColumn('filled', 'Filled'), numberColumn('minimum', 'Minimum staff'), { key: 'coverage', label: 'Filled', kind: 'percent' }, textColumn('short', 'Below minimum')],
      categories,
      async run(context, window) {
        const { where } = await shiftWhere(prisma, context);
        const [shifts, requirements] = await Promise.all([
          prisma.rotaShift.findMany({ where: { ...where, status: { not: 'CANCELLED' } }, select: { shiftDate: true, careHomeId: true, shiftType: true, userId: true }, orderBy: { shiftDate: 'asc' }, take: COVERAGE_SHIFT_CAP }),
          prisma.staffingRequirement.findMany({ where: { organisationId: context.organisationId, careHomeId: { in: context.homeIds }, departmentId: null } }),
        ]);
        const homes = homeLookup(context);
        const groups = new Map<string, { date: string; careHomeId: string; shiftType: string; shifts: number; people: Set<string>; filled: number }>();
        for (const shift of shifts) {
          const date = dateOnly(shift.shiftDate) as string;
          const key = `${date}|${shift.careHomeId}|${shift.shiftType}`;
          const group = groups.get(key) ?? { date, careHomeId: shift.careHomeId, shiftType: shift.shiftType, shifts: 0, filled: 0, people: new Set<string>() };
          group.shifts++;
          if (shift.userId) {
            group.filled++;
            group.people.add(shift.userId);
          }
          groups.set(key, group);
        }
        const rows = [...groups.values()].map((group) => {
          const minimum = requirements.find((row) => row.careHomeId === group.careHomeId && row.shiftType === group.shiftType)?.minimumStaff ?? null;
          return { date: group.date, careHome: homes.get(group.careHomeId)?.name ?? '', shift: typeLabel(group.shiftType), shifts: group.shifts, filled: group.filled, minimum, coverage: percentOf(group.filled, group.shifts), short: minimum !== null && group.people.size < minimum ? 'Yes' : 'No' };
        });
        const filled = shifts.filter((shift) => shift.userId).length;
        return {
          rows: rows.slice(window.skip, window.skip + window.take),
          total: rows.length,
          summary: [{ label: 'Coverage', value: `${percentOf(filled, shifts.length)}%` }, { label: 'Times below minimum', value: rows.filter((row) => row.short === 'Yes').length }],
          note: 'Minimum staffing shown is the whole-home figure. Days with no shifts at all are not listed; see Gaps and cover.',
        };
      },
    },
    {
      ...COMMON,
      key: 'absence',
      title: 'Absence',
      description: 'Leave, sickness and other absence, with its approval status.',
      permission: 'rota:view',
      filters: ['regionId', 'careHomeId', 'startDate', 'endDate', 'ownerId'],
      categoryLabel: null,
      dateBasis: 'first day of the absence',
      columns: [textColumn('employee', 'Employee'), textColumn('careHome', 'Care home'), textColumn('type', 'Type'), dateColumn('from', 'First day'), dateColumn('to', 'Last day'), numberColumn('days', 'Calendar days'), textColumn('status', 'Status')],
      async run(context, window) {
        const where = { organisationId: context.organisationId, careHomeId: { in: context.homeIds }, status: { in: ['PENDING' as const, 'APPROVED' as const] }, ...(context.filters.ownerId ? { userId: context.filters.ownerId } : {}), ...rangeWhere('startsOn', context.range) };
        const [rows, total, grouped] = await Promise.all([
          prisma.staffAbsence.findMany({ where, orderBy: [{ startsOn: 'asc' }], skip: window.skip, take: window.take }),
          prisma.staffAbsence.count({ where }),
          prisma.staffAbsence.groupBy({ by: ['type'], where, _count: { _all: true } }),
        ]);
        const homes = homeLookup(context);
        const names = await staffNames(prisma, context, rows.map((row) => row.userId));
        const label = (type: string) => ABSENCE_TYPE_LABELS[type as AbsenceType] ?? type;
        return {
          rows: rows.map((row) => ({ employee: names.get(row.userId) ?? 'Unknown', careHome: homes.get(row.careHomeId)?.name ?? '', type: row.otherType ?? label(row.type), from: dateOnly(row.startsOn), to: dateOnly(row.endsOn), days: Math.round((row.endsOn.getTime() - row.startsOn.getTime()) / 86_400_000) + 1, status: row.status === 'APPROVED' ? 'Approved' : 'Waiting' })),
          total,
          summary: grouped.map((entry) => ({ label: label(entry.type), value: entry._count._all })),
        };
      },
    },
  ];
}
