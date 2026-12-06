import { Injectable } from '@nestjs/common';
import { PrismaService, type RotaShift } from '@growthplug-care/db';
import { breakMinutes, scheduledMinutes, workedMinutes } from './helpers/attendance.helper';
import { timesheetFigures } from './helpers/timesheet.helper';
import { RotaHomeService } from './rota-home.service';

/**
 * Builds timesheets from the published schedule and attendance. Only sheets nobody has submitted
 * are refreshed: once submitted, figures change only through the workflow.
 */
@Injectable()
export class TimesheetSyncService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly homes: RotaHomeService,
  ) {}

  /** Sheets for finished, published shifts matching `where`. */
  async syncShifts(where: object, now = new Date()): Promise<number> {
    const shifts = await this.prisma.rotaShift.findMany({ where: { ...where, status: 'PUBLISHED', userId: { not: null }, OR: [{ endAt: { lte: now } }, { id: { in: await this.clockedOut(where) } }] } as never, orderBy: { startAt: 'asc' }, take: 2000 });
    let changed = 0;
    for (const shift of shifts) changed += (await this.sync(shift)) ? 1 : 0;
    return changed;
  }

  async sync(shift: RotaShift): Promise<boolean> {
    if (!shift.userId || shift.status !== 'PUBLISHED') return false;
    const existing = await this.prisma.timesheet.findUnique({ where: { shiftId: shift.id } });
    if (existing && existing.status !== 'OPEN' && existing.status !== 'REJECTED') return false;
    const [record, settings, onLeave] = await Promise.all([
      this.prisma.attendanceRecord.findUnique({ where: { shiftId: shift.id }, include: { breaks: true } }),
      this.homes.settings(shift.careHomeId),
      this.prisma.staffAbsence.count({ where: { organisationId: shift.organisationId, userId: shift.userId, status: 'APPROVED', startsOn: { lte: shift.shiftDate }, endsOn: { gte: shift.shiftDate } } }),
    ]);
    const actualMinutes = (record && workedMinutes(record)) || 0;
    const planned = scheduledMinutes(shift, settings.paidBreaks);
    const approved = existing?.approvedOvertimeMinutes ?? 0;
    const figures = timesheetFigures({ scheduledMinutes: planned, actualMinutes, overtimeThreshold: settings.overtimeThreshold, approvedOvertimeMinutes: approved });
    // An overtime decision stands only while the extra time it was about is unchanged.
    const unchanged = existing && existing.extraMinutes === figures.extraMinutes;
    const data = {
      userId: shift.userId, workDate: shift.shiftDate, scheduledMinutes: planned, clockInAt: record?.clockInAt ?? null, clockOutAt: record?.clockOutAt ?? null,
      breakMinutes: record?.clockOutAt ? breakMinutes(record.breaks, record.clockOutAt) : 0, actualMinutes, isAbsent: record?.isAbsent || (!record?.clockInAt && onLeave > 0),
      extraMinutes: figures.extraMinutes,
      ...(unchanged ? { payableMinutes: figures.payableMinutes } : { overtimeStatus: figures.extraMinutes ? 'PENDING' : 'NONE', approvedOvertimeMinutes: 0, overtimeCategoryId: null, payableMinutes: Math.min(actualMinutes, planned) }),
    };
    await this.prisma.timesheet.upsert({ where: { shiftId: shift.id }, create: { ...data, shiftId: shift.id, careHomeId: shift.careHomeId, organisationId: shift.organisationId }, update: data });
    return true;
  }

  /** Shifts finished early have a sheet as soon as the person clocks out. */
  private async clockedOut(where: object): Promise<string[]> {
    const open = await this.prisma.rotaShift.findMany({ where: { ...where, status: 'PUBLISHED', endAt: { gt: new Date() }, startAt: { lte: new Date() } } as never, select: { id: true }, take: 500 });
    if (!open.length) return [];
    const done = await this.prisma.attendanceRecord.findMany({ where: { shiftId: { in: open.map((row) => row.id) }, clockOutAt: { not: null } }, select: { shiftId: true } });
    return done.map((row) => row.shiftId);
  }
}
