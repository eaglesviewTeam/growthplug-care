import { Injectable } from '@nestjs/common';
import { PrismaService, type Timesheet } from '@growthplug-care/db';
import type { OvertimeStatus, TimesheetView } from '@growthplug-care/shared-types';

/** Adds the names and shift times a timesheet is read with, and why one cannot yet be submitted. */
@Injectable()
export class TimesheetViewService {
  constructor(private readonly prisma: PrismaService) {}

  async many(rows: Timesheet[]): Promise<TimesheetView[]> {
    if (!rows.length) return [];
    const [users, shifts, categories, records] = await Promise.all([
      this.prisma.user.findMany({ where: { id: { in: rows.map((row) => row.userId) } }, select: { id: true, displayName: true, employeeId: true } }),
      this.prisma.rotaShift.findMany({ where: { id: { in: rows.map((row) => row.shiftId) } }, select: { id: true, startTime: true, endTime: true } }),
      this.prisma.overtimeCategory.findMany({ where: { id: { in: rows.map((row) => row.overtimeCategoryId).filter((id): id is string => !!id) } }, select: { id: true, name: true } }),
      this.prisma.attendanceRecord.findMany({ where: { shiftId: { in: rows.map((row) => row.shiftId) } }, select: { shiftId: true, needsCheck: true } }),
    ]);
    const people = new Map(users.map((row) => [row.id, row]));
    const times = new Map(shifts.map((row) => [row.id, row]));
    const labels = new Map(categories.map((row) => [row.id, row.name]));
    const unchecked = new Set(records.filter((row) => row.needsCheck).map((row) => row.shiftId));
    return rows.map((row) => ({
      id: row.id, careHomeId: row.careHomeId, userId: row.userId, userName: people.get(row.userId)?.displayName ?? 'Unknown', employeeId: people.get(row.userId)?.employeeId ?? null,
      workDate: row.workDate.toISOString().slice(0, 10), shiftStart: times.get(row.shiftId)?.startTime ?? '', shiftEnd: times.get(row.shiftId)?.endTime ?? '',
      scheduledMinutes: row.scheduledMinutes, clockInAt: row.clockInAt?.toISOString() ?? null, clockOutAt: row.clockOutAt?.toISOString() ?? null, breakMinutes: row.breakMinutes,
      actualMinutes: row.actualMinutes, varianceMinutes: row.actualMinutes - row.scheduledMinutes, extraMinutes: row.extraMinutes, overtimeStatus: row.overtimeStatus as OvertimeStatus,
      approvedOvertimeMinutes: row.approvedOvertimeMinutes, overtimeCategory: row.overtimeCategoryId ? labels.get(row.overtimeCategoryId) ?? null : null, payableMinutes: row.payableMinutes,
      isAbsent: row.isAbsent, status: row.status, employeeNote: row.employeeNote, managerComment: row.managerComment, exportedAt: row.exportedAt?.toISOString() ?? null,
      problem: this.problem(row, unchecked.has(row.shiftId)),
    }));
  }

  problem(row: Pick<Timesheet, 'isAbsent' | 'clockInAt' | 'clockOutAt'>, needsCheck: boolean): string | null {
    if (needsCheck) return 'The attendance record is waiting to be checked by a manager.';
    if (row.isAbsent) return null;
    if (!row.clockInAt || !row.clockOutAt) return 'Clock times are missing. Ask for a correction.';
    return null;
  }

  async one(row: Timesheet): Promise<TimesheetView> {
    return (await this.many([row]))[0];
  }
}
