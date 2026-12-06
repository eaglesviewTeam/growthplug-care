import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService, type RotaShift } from '@growthplug-care/db';
import { CLOCK_IN_EARLY_MINUTES, type AttendanceView, type ClockState, type RequestUser, type RotaSettingsView } from '@growthplug-care/shared-types';
import { AccessService } from '../access/access.service';
import { AuditService } from '../audit/audit.service';
import { scopeToOrganisation } from '../common/helpers/organisation-scope.helper';
import { AttendanceViewService } from './attendance-view.service';
import { ClockDto } from './dto/attendance.dto';
import { distanceMetres } from './helpers/attendance.helper';
import { RotaHomeService } from './rota-home.service';

const HOUR = 3_600_000;
/** How long after a shift ends the person can still clock out of it themselves. */
const SELF_CLOCK_OUT_HOURS = 12;

/** A person clocking themselves in and out, and recording breaks, against their own published shift. */
@Injectable()
export class AttendanceClockService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly access: AccessService,
    private readonly auditLog: AuditService,
    private readonly homes: RotaHomeService,
    private readonly views: AttendanceViewService,
  ) {}

  async state(user: RequestUser): Promise<ClockState> {
    const now = new Date();
    const candidates = await this.prisma.rotaShift.findMany({
      where: { ...this.own(user), startAt: { lte: new Date(now.getTime() + CLOCK_IN_EARLY_MINUTES * 60_000) }, endAt: { gte: new Date(now.getTime() - SELF_CLOCK_OUT_HOURS * HOUR) } },
      orderBy: { startAt: 'desc' },
    });
    const views = await this.views.many(candidates, now);
    // An unfinished shift comes first, then one still to be started.
    const current = views.find((view) => view.clockInAt && !view.clockOutAt) ?? [...views].reverse().find((view) => !view.clockInAt && new Date(view.shift.endAt) > now) ?? views[0] ?? null;
    return { current, checksLocation: current ? (await this.homes.settings(current.shift.careHomeId)).geolocationEnabled : false };
  }

  async clockIn(user: RequestUser, shiftId: string, dto: ClockDto): Promise<AttendanceView> {
    const shift = await this.require(user, shiftId);
    const now = new Date();
    if (now.getTime() < shift.startAt.getTime() - CLOCK_IN_EARLY_MINUTES * 60_000) throw new ConflictException('It is too early to clock in for this shift.');
    if (now > shift.endAt) throw new ConflictException('This shift has ended. Ask for the times to be added as a correction.');
    const existing = await this.views.record(shiftId);
    if (existing?.clockInAt) throw new ConflictException('You have already clocked in.');
    if (existing?.isAbsent) throw new ConflictException('You are recorded as absent. Speak to your manager.');
    // A forgotten clock-out from days ago must not stop someone starting today's shift.
    const recently = new Date(now.getTime() - SELF_CLOCK_OUT_HOURS * HOUR);
    if (await this.prisma.attendanceRecord.count({ where: { userId: user.id, shiftId: { not: shiftId }, clockOutAt: null, clockInAt: { gte: recently } } })) throw new ConflictException('Clock out of your other shift first.');
    const location = this.verifyLocation(await this.homes.settings(shift.careHomeId), dto);
    const data = { clockInAt: now, clockInMethod: dto.method, locationVerified: location, needsCheck: location === false, recordedById: user.id };
    await this.prisma.attendanceRecord.upsert({ where: { shiftId }, create: { ...data, shiftId, userId: user.id, careHomeId: shift.careHomeId, organisationId: shift.organisationId }, update: data });
    await this.audit(user, shift, 'attendance.clocked.in');
    return this.views.one(shift);
  }

  async clockOut(user: RequestUser, shiftId: string, dto: ClockDto): Promise<AttendanceView> {
    const shift = await this.require(user, shiftId);
    const record = await this.open(shiftId);
    const now = new Date();
    if (now.getTime() > shift.endAt.getTime() + SELF_CLOCK_OUT_HOURS * HOUR) throw new ConflictException('It is too late to clock out. Ask for the time to be added as a correction.');
    const location = this.verifyLocation(await this.homes.settings(shift.careHomeId), dto);
    await this.prisma.$transaction([
      this.prisma.attendanceBreak.updateMany({ where: { attendanceId: record.id, endAt: null }, data: { endAt: now } }),
      this.prisma.attendanceRecord.update({ where: { id: record.id }, data: { clockOutAt: now, clockOutMethod: dto.method, ...(location === false ? { locationVerified: false, needsCheck: true } : {}) } }),
    ]);
    await this.audit(user, shift, 'attendance.clocked.out');
    return this.views.one(shift);
  }

  async startBreak(user: RequestUser, shiftId: string): Promise<AttendanceView> {
    const shift = await this.require(user, shiftId);
    const record = await this.open(shiftId);
    if (record.breaks.some((entry) => !entry.endAt)) throw new ConflictException('You are already on a break.');
    await this.prisma.attendanceBreak.create({ data: { attendanceId: record.id, startAt: new Date(), isPaid: (await this.homes.settings(shift.careHomeId)).paidBreaks } });
    return this.views.one(shift);
  }

  async endBreak(user: RequestUser, shiftId: string): Promise<AttendanceView> {
    const shift = await this.require(user, shiftId);
    const record = await this.open(shiftId);
    const { count } = await this.prisma.attendanceBreak.updateMany({ where: { attendanceId: record.id, endAt: null }, data: { endAt: new Date() } });
    if (!count) throw new ConflictException('You are not on a break.');
    return this.views.one(shift);
  }

  /** null when the home does not check, true when the person is at the home. Coordinates are not kept. */
  private verifyLocation(settings: RotaSettingsView, dto: ClockDto): boolean | null {
    if (!settings.geolocationEnabled || settings.latitude === null || settings.longitude === null) return null;
    if (dto.latitude === undefined || dto.longitude === undefined) return false;
    return distanceMetres({ latitude: settings.latitude, longitude: settings.longitude }, { latitude: dto.latitude, longitude: dto.longitude }) <= settings.geofenceMetres;
  }

  private own(user: RequestUser) {
    return { ...scopeToOrganisation(user.organisationId as string, {}), ...this.access.homeFilter(user, 'rota:submit'), userId: user.id, status: 'PUBLISHED' as const };
  }

  private async require(user: RequestUser, shiftId: string): Promise<RotaShift> {
    const shift = await this.prisma.rotaShift.findFirst({ where: { ...this.own(user), id: shiftId } });
    if (!shift) throw new NotFoundException('Shift not found.');
    return shift;
  }

  private async open(shiftId: string) {
    const record = await this.views.record(shiftId);
    if (!record?.clockInAt) throw new ConflictException('Clock in first.');
    if (record.clockOutAt) throw new ConflictException('You have already clocked out.');
    return record;
  }

  private audit(user: RequestUser, shift: RotaShift, action: string) {
    return this.auditLog.record(user, { action, entityType: 'RotaShift', entityId: shift.id, careHomeId: shift.careHomeId });
  }
}
