import { BadRequestException, ConflictException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService, type AttendanceCorrection, type Prisma, type RotaShift } from '@growthplug-care/db';
import { STAFF_REQUEST_STATUSES, hasPermission, type AttendanceCorrectionView, type AttendanceView, type Paginated, type RequestUser, type RotaShiftView } from '@growthplug-care/shared-types';
import { AccessService } from '../access/access.service';
import { AuditService } from '../audit/audit.service';
import { Pagination } from '../common/dto/pagination.dto';
import { enumFilter, scopeToOrganisation } from '../common/helpers/organisation-scope.helper';
import { AttendanceViewService } from './attendance-view.service';
import { AttendanceCorrectionDto, ListAttendanceDto, ManagerAttendanceDto } from './dto/attendance.dto';
import { DecideStaffRequestDto, ListStaffRequestsDto } from './dto/rota-staffing.dto';
import { RotaHomeService } from './rota-home.service';
import { RotaViewService } from './rota-view.service';
import { TimesheetSyncService } from './timesheet-sync.service';

const ENTITY = 'RotaShift';
const MINUTE = 60_000;
const MAXIMUM_SHIFT_HOURS = 24;

/** The attendance register, manager-assisted clocking and corrections that need a second person. */
@Injectable()
export class AttendanceManageService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly access: AccessService,
    private readonly auditLog: AuditService,
    private readonly homes: RotaHomeService,
    private readonly views: AttendanceViewService,
    private readonly rota: RotaViewService,
    private readonly timesheets: TimesheetSyncService,
  ) {}

  async register(user: RequestUser, query: ListAttendanceDto): Promise<Paginated<AttendanceView>> {
    await this.homes.require(user, 'timesheet:view', query.careHomeId);
    const where = { ...scopeToOrganisation(user.organisationId as string, { careHomeId: query.careHomeId }), status: 'PUBLISHED' as const, userId: { not: null }, shiftDate: new Date(query.date) };
    const [rows, total] = await Promise.all([
      this.prisma.rotaShift.findMany({ where, orderBy: { startAt: 'asc' }, skip: query.skip, take: query.limit }),
      this.prisma.rotaShift.count({ where }),
    ]);
    return Pagination.of(await this.views.many(rows), total, query) as unknown as Paginated<AttendanceView>;
  }

  /** A manager clocks someone in or out, or records that they did not come. */
  async assist(user: RequestUser, shiftId: string, dto: ManagerAttendanceDto): Promise<AttendanceView> {
    const shift = await this.requireShift(user, shiftId, 'timesheet:edit');
    if (shift.userId === user.id) throw new ForbiddenException('Someone else must record your attendance for you.');
    const now = new Date();
    if (now < new Date(shift.startAt.getTime() - 60 * MINUTE)) throw new ConflictException('This shift has not started yet.');
    const record = await this.views.record(shiftId);
    let data: Prisma.AttendanceRecordUncheckedUpdateInput;
    if (dto.action === 'ABSENT') {
      if (record?.clockInAt) throw new ConflictException('They have already clocked in.');
      data = { isAbsent: true, needsCheck: false };
    } else if (dto.action === 'CLOCK_IN') {
      if (record?.clockInAt) throw new ConflictException('They have already clocked in.');
      if (now > shift.endAt) throw new ConflictException('The shift has ended. Add the times as a correction.');
      data = { clockInAt: now, clockInMethod: 'MANAGER', isAbsent: false };
    } else {
      if (!record?.clockInAt || record.clockOutAt) throw new ConflictException('There is no open clock-in to close.');
      if (now.getTime() > shift.endAt.getTime() + 12 * 60 * MINUTE) throw new ConflictException('Add the finish time as a correction.');
      await this.prisma.attendanceBreak.updateMany({ where: { attendanceId: record.id, endAt: null }, data: { endAt: now } });
      data = { clockOutAt: now, clockOutMethod: 'MANAGER' };
    }
    await this.prisma.attendanceRecord.upsert({ where: { shiftId }, create: { ...(data as Prisma.AttendanceRecordUncheckedCreateInput), shiftId, userId: shift.userId as string, careHomeId: shift.careHomeId, organisationId: shift.organisationId, recordedById: user.id }, update: data });
    await this.auditLog.record(user, { action: 'attendance.recorded.by.manager', entityType: ENTITY, entityId: shiftId, careHomeId: shift.careHomeId, metadata: { what: dto.action } });
    return this.views.one(shift);
  }

  /** Confirms a record that was flagged, for example a clock-in away from the home. */
  async check(user: RequestUser, shiftId: string): Promise<AttendanceView> {
    const shift = await this.requireShift(user, shiftId, 'timesheet:edit');
    if (shift.userId === user.id) throw new ForbiddenException('Someone else must check your attendance.');
    const { count } = await this.prisma.attendanceRecord.updateMany({ where: { shiftId, needsCheck: true }, data: { needsCheck: false, checkedById: user.id, checkedAt: new Date() } });
    if (!count) throw new ConflictException('There is nothing waiting to be checked.');
    await this.auditLog.record(user, { action: 'attendance.checked', entityType: ENTITY, entityId: shiftId, careHomeId: shift.careHomeId });
    return this.views.one(shift);
  }

  async requestCorrection(user: RequestUser, shiftId: string, dto: AttendanceCorrectionDto): Promise<AttendanceCorrectionView> {
    const found = await this.prisma.rotaShift.findFirst({ where: { ...scopeToOrganisation(user.organisationId as string, { id: shiftId }), status: 'PUBLISHED', userId: { not: null } } });
    const own = found?.userId === user.id && hasPermission(user.access, 'rota:submit', found.careHomeId);
    if (!found || (!own && !hasPermission(user.access, 'timesheet:edit', found.careHomeId))) throw new NotFoundException('Shift not found.');
    const clockInAt = new Date(dto.clockInAt);
    const clockOutAt = new Date(dto.clockOutAt);
    const length = (clockOutAt.getTime() - clockInAt.getTime()) / MINUTE;
    if (length <= 0 || length > MAXIMUM_SHIFT_HOURS * 60 || dto.breakMinutes >= length) throw new BadRequestException('Check the times and break.');
    if (clockOutAt > new Date()) throw new BadRequestException('The finish time is in the future.');
    if (Math.abs(clockInAt.getTime() - found.startAt.getTime()) > MAXIMUM_SHIFT_HOURS * 60 * MINUTE) throw new BadRequestException('Those times are too far from the shift.');
    if (await this.prisma.attendanceCorrection.count({ where: { shiftId, status: 'PENDING' } })) throw new ConflictException('A correction is already waiting for this shift.');
    const row = await this.prisma.attendanceCorrection.create({ data: { organisationId: found.organisationId, careHomeId: found.careHomeId, shiftId, userId: found.userId as string, clockInAt, clockOutAt, breakMinutes: dto.breakMinutes, reason: dto.reason.trim(), requestedById: user.id } });
    const approvers = await this.access.usersWithPermission(found.organisationId, 'timesheet:approve', found.careHomeId);
    await this.homes.tell(found.organisationId, approvers.filter((id) => id !== user.id), 'An attendance correction is waiting', found.shiftDate.toISOString().slice(0, 10), '/rota/attendance/');
    await this.auditLog.record(user, { action: 'attendance.correction.requested', entityType: ENTITY, entityId: shiftId, careHomeId: found.careHomeId });
    return (await this.many([row]))[0];
  }

  async corrections(user: RequestUser, query: ListStaffRequestsDto): Promise<Paginated<AttendanceCorrectionView>> {
    const where = { ...scopeToOrganisation(user.organisationId as string, {}), ...enumFilter(query.status, STAFF_REQUEST_STATUSES, 'status'), ...(query.careHomeId ? { careHomeId: query.careHomeId } : {}), AND: [this.access.homeFilter(user, 'timesheet:view')] };
    const [rows, total] = await Promise.all([
      this.prisma.attendanceCorrection.findMany({ where: where as never, orderBy: { createdAt: 'desc' }, skip: query.skip, take: query.limit }),
      this.prisma.attendanceCorrection.count({ where: where as never }),
    ]);
    return Pagination.of(await this.many(rows), total, query) as unknown as Paginated<AttendanceCorrectionView>;
  }

  async decideCorrection(user: RequestUser, id: string, dto: DecideStaffRequestDto): Promise<AttendanceCorrectionView> {
    const row = await this.prisma.attendanceCorrection.findFirst({ where: { ...scopeToOrganisation(user.organisationId as string, { id }), ...this.access.homeFilter(user, 'timesheet:approve') } });
    if (!row) throw new NotFoundException('Correction not found.');
    if (row.userId === user.id || row.requestedById === user.id) throw new ForbiddenException('A correction must be approved by someone who did not ask for it and whose time it is not.');
    if (row.status !== 'PENDING') throw new ConflictException('This has already been decided.');
    if (dto.decision === 'APPROVE' && (await this.prisma.timesheet.count({ where: { shiftId: row.shiftId, status: 'APPROVED' } }))) throw new ConflictException('The timesheet for this shift is approved. Reopen it first.');
    if (dto.decision === 'REJECT' && !dto.note?.trim()) throw new BadRequestException('Say why it is declined.');
    const previous = dto.decision === 'APPROVE' ? await this.apply(user, row) : null;
    if (previous) await this.refreshTimesheet(row.shiftId);
    const updated = await this.prisma.attendanceCorrection.update({ where: { id }, data: { status: dto.decision === 'APPROVE' ? 'APPROVED' : 'REJECTED', decidedById: user.id, decidedAt: new Date(), decisionNote: dto.note?.trim() || null, ...(previous ? { previous } : {}) } });
    await this.homes.tell(row.organisationId, [row.userId, row.requestedById].filter((person) => person !== user.id), 'An attendance correction has been decided', '', '/rota/clock/');
    await this.auditLog.record(user, { action: 'attendance.correction.decided', entityType: ENTITY, entityId: row.shiftId, careHomeId: row.careHomeId, metadata: { status: updated.status } });
    return (await this.many([updated]))[0];
  }

  /** Corrected times send a submitted sheet back to the person to review again. */
  private async refreshTimesheet(shiftId: string) {
    await this.prisma.timesheet.updateMany({ where: { shiftId, status: { in: ['SUBMITTED', 'VERIFIED'] } }, data: { status: 'OPEN', verifiedById: null, verifiedAt: null } });
    await this.timesheets.sync(await this.prisma.rotaShift.findUniqueOrThrow({ where: { id: shiftId } }));
  }

  /** Writes the corrected times and returns what was there before. */
  private async apply(user: RequestUser, row: AttendanceCorrection): Promise<Prisma.InputJsonObject> {
    const before = await this.views.record(row.shiftId);
    const settings = await this.homes.settings(row.careHomeId);
    const data = { clockInAt: row.clockInAt, clockOutAt: row.clockOutAt, clockInMethod: 'MANUAL', clockOutMethod: 'MANUAL', isAbsent: false, needsCheck: false, checkedById: user.id, checkedAt: new Date() };
    const record = await this.prisma.attendanceRecord.upsert({ where: { shiftId: row.shiftId }, create: { ...data, shiftId: row.shiftId, userId: row.userId, careHomeId: row.careHomeId, organisationId: row.organisationId, recordedById: row.requestedById }, update: data });
    await this.prisma.attendanceBreak.deleteMany({ where: { attendanceId: record.id } });
    if (row.breakMinutes) {
      // Only the length of the break is corrected, so it is placed in the middle of the time worked.
      const startAt = new Date((row.clockInAt.getTime() + row.clockOutAt.getTime()) / 2 - (row.breakMinutes * MINUTE) / 2);
      await this.prisma.attendanceBreak.create({ data: { attendanceId: record.id, startAt, endAt: new Date(startAt.getTime() + row.breakMinutes * MINUTE), isPaid: settings.paidBreaks } });
    }
    return {
      clockInAt: before?.clockInAt?.toISOString() ?? null, clockOutAt: before?.clockOutAt?.toISOString() ?? null, isAbsent: before?.isAbsent ?? false,
      breaks: (before?.breaks ?? []).map((entry) => ({ startAt: entry.startAt.toISOString(), endAt: entry.endAt?.toISOString() ?? null })),
    };
  }

  private async requireShift(user: RequestUser, shiftId: string, key: 'timesheet:edit'): Promise<RotaShift> {
    const shift = await this.prisma.rotaShift.findFirst({ where: { ...scopeToOrganisation(user.organisationId as string, { id: shiftId }), ...this.access.homeFilter(user, key), status: 'PUBLISHED', userId: { not: null } } });
    if (!shift) throw new NotFoundException('Shift not found.');
    return shift;
  }

  private async many(rows: AttendanceCorrection[]): Promise<AttendanceCorrectionView[]> {
    if (!rows.length) return [];
    const shifts = await this.rota.many(await this.prisma.rotaShift.findMany({ where: { id: { in: rows.map((row) => row.shiftId) }, organisationId: rows[0].organisationId } }));
    const byId = new Map(shifts.map((shift) => [shift.id, shift]));
    const names = await this.rota.userNames(rows.flatMap((row) => [row.userId, row.requestedById]));
    return rows.filter((row) => byId.has(row.shiftId)).map((row) => ({
      id: row.id, userId: row.userId, userName: names.get(row.userId) ?? 'Unknown', requestedById: row.requestedById, requestedByName: names.get(row.requestedById) ?? 'Unknown',
      shift: { ...(byId.get(row.shiftId) as RotaShiftView), residentIds: [] }, clockInAt: row.clockInAt.toISOString(), clockOutAt: row.clockOutAt.toISOString(), breakMinutes: row.breakMinutes, reason: row.reason, status: row.status, decisionNote: row.decisionNote,
    }));
  }
}
