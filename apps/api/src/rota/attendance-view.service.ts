import { Injectable } from '@nestjs/common';
import { PrismaService, type AttendanceBreak, type AttendanceRecord, type RotaShift } from '@growthplug-care/db';
import type { AttendanceView, ClockingMethod } from '@growthplug-care/shared-types';
import { attendanceConcerns, attendanceStatus, breakMinutes, lateMinutes, workedMinutes } from './helpers/attendance.helper';
import { RotaHomeService } from './rota-home.service';
import { RotaViewService } from './rota-view.service';

/** Puts shifts and what was actually clocked side by side. */
@Injectable()
export class AttendanceViewService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly homes: RotaHomeService,
    private readonly views: RotaViewService,
  ) {}

  record(shiftId: string): Promise<(AttendanceRecord & { breaks: AttendanceBreak[] }) | null> {
    return this.prisma.attendanceRecord.findUnique({ where: { shiftId }, include: { breaks: { orderBy: { startAt: 'asc' } } } });
  }

  async many(shifts: RotaShift[], now = new Date()): Promise<AttendanceView[]> {
    if (!shifts.length) return [];
    const [records, views, absences, photos] = await Promise.all([
      this.prisma.attendanceRecord.findMany({ where: { shiftId: { in: shifts.map((row) => row.id) } }, include: { breaks: { orderBy: { startAt: 'asc' } } } }),
      this.views.many(shifts),
      this.prisma.staffAbsence.findMany({ where: { organisationId: shifts[0].organisationId, status: 'APPROVED', userId: { in: shifts.map((row) => row.userId).filter((id): id is string => !!id) } }, select: { userId: true, startsOn: true, endsOn: true } }),
      this.prisma.evidence.groupBy({ by: ['linkedEntityId'], where: { organisationId: shifts[0].organisationId, linkedEntityType: 'ShiftClocking', deletedAt: null, linkedEntityId: { in: shifts.map((row) => row.id) } }, _count: { _all: true } }),
    ]);
    const photoCounts = new Map(photos.map((row) => [row.linkedEntityId, row._count._all]));
    const byShift = new Map(records.map((row) => [row.shiftId, row]));
    const grace = new Map<string, number>();
    for (const home of new Set(shifts.map((row) => row.careHomeId))) grace.set(home, (await this.homes.settings(home)).lateGraceMinutes);
    return shifts.map((shift, index) => {
      const record = byShift.get(shift.id) ?? null;
      const minutes = grace.get(shift.careHomeId) as number;
      const onLeave = absences.some((row) => row.userId === shift.userId && row.startsOn <= shift.shiftDate && row.endsOn >= shift.shiftDate);
      return {
        shift: views[index],
        status: attendanceStatus(shift, record, now, minutes, onLeave),
        clockInAt: record?.clockInAt?.toISOString() ?? null,
        clockInMethod: (record?.clockInMethod as ClockingMethod) ?? null,
        clockOutAt: record?.clockOutAt?.toISOString() ?? null,
        clockOutMethod: (record?.clockOutMethod as ClockingMethod) ?? null,
        locationVerified: record?.locationVerified ?? null,
        breaks: (record?.breaks ?? []).map((entry) => ({ startAt: entry.startAt.toISOString(), endAt: entry.endAt?.toISOString() ?? null, isPaid: entry.isPaid })),
        breakMinutes: record ? breakMinutes(record.breaks, record.clockOutAt ?? now) : 0,
        workedMinutes: record ? workedMinutes(record) : null,
        lateMinutes: lateMinutes(shift, record?.clockInAt, minutes),
        concerns: attendanceConcerns(shift, record),
        photoCount: photoCounts.get(shift.id) ?? 0,
      };
    });
  }

  async one(shift: RotaShift): Promise<AttendanceView> {
    return (await this.many([shift]))[0];
  }
}
