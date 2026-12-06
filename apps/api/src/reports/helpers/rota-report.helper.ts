import type { PrismaService } from '@growthplug-care/db';
import type { ReportColumn } from '@growthplug-care/shared-types';
import type { ReportContext } from '../interfaces/report-definition.interface';
import { rangeWhere } from './report-filters.helper';
import { userNames } from './report-lookup.helper';

export const hoursOf = (minutes: number) => Math.round((minutes / 60) * 100) / 100;

export const textColumn = (key: string, label: string): ReportColumn => ({ key, label, kind: 'text' });
export const numberColumn = (key: string, label: string): ReportColumn => ({ key, label, kind: 'number' });
export const dateColumn = (key: string, label: string): ReportColumn => ({ key, label, kind: 'date' });

/** Departments of the homes in the report; the category filter picks one by name. */
export async function departmentLookup(prisma: PrismaService, context: ReportContext) {
  const rows = await prisma.department.findMany({ where: { organisationId: context.organisationId, careHomeId: { in: context.homeIds } }, select: { id: true, name: true } });
  return { names: new Map(rows.map((row) => [row.id, row.name])), chosen: context.filters.category ? rows.filter((row) => row.name === context.filters.category).map((row) => row.id) : null };
}

/** Shifts for the report's homes, dates, department and employee. */
export async function shiftWhere(prisma: PrismaService, context: ReportContext) {
  const departments = await departmentLookup(prisma, context);
  return {
    departments,
    where: {
      organisationId: context.organisationId,
      careHomeId: { in: context.homeIds },
      ...(departments.chosen ? { departmentId: { in: departments.chosen } } : {}),
      ...(context.filters.ownerId ? { userId: context.filters.ownerId } : {}),
      ...rangeWhere('shiftDate', context.range),
    },
  };
}

/** Timesheets for the report's homes, dates, employee and, through their shifts, department. */
export async function timesheetWhere(prisma: PrismaService, context: ReportContext) {
  const departments = await departmentLookup(prisma, context);
  const shiftIds = departments.chosen
    ? (await prisma.rotaShift.findMany({ where: { organisationId: context.organisationId, departmentId: { in: departments.chosen } }, select: { id: true } })).map((row) => row.id)
    : null;
  return {
    organisationId: context.organisationId,
    careHomeId: { in: context.homeIds },
    ...(shiftIds ? { shiftId: { in: shiftIds } } : {}),
    ...(context.filters.ownerId ? { userId: context.filters.ownerId } : {}),
    ...rangeWhere('workDate', context.range),
  };
}

export const staffNames = (prisma: PrismaService, context: ReportContext, ids: Array<string | null>) => userNames(prisma, context.organisationId, ids);

export async function departmentNames(prisma: PrismaService, context: ReportContext): Promise<string[]> {
  const rows = await prisma.department.findMany({ where: { organisationId: context.organisationId, careHomeId: { in: context.homeIds } }, select: { name: true }, orderBy: { name: 'asc' } });
  return [...new Set(rows.map((row) => row.name))];
}
