import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { randomUUID } from 'crypto';
import { PrismaService, type RotaShift } from '@growthplug-care/db';
import { ROTA_MAXIMUM_RANGE_DAYS, datesBetween, shiftPeriod, type Paginated, type RequestUser, type RotaShiftView, type RotaShiftsSaved, type RotaStaffOption } from '@growthplug-care/shared-types';
import { AccessService } from '../access/access.service';
import { AuditService } from '../audit/audit.service';
import { Pagination } from '../common/dto/pagination.dto';
import { enumFilter, scopeToOrganisation } from '../common/helpers/organisation-scope.helper';
import { NotificationsService } from '../notifications/notifications.service';
import { CreateShiftsDto, ListShiftsDto, ShiftDetailsDto, ShiftRangeDto, UpdateShiftDto } from './dto/rota-shift.dto';
import { RotaEligibilityService } from './rota-eligibility.service';
import { RotaViewService } from './rota-view.service';

const SHIFT_ENTITY = 'RotaShift';

/** Planning shifts: single, bulk and recurring creation, changes, cancellation and publication. */
@Injectable()
export class RotaShiftsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly access: AccessService,
    private readonly auditLog: AuditService,
    private readonly notifications: NotificationsService,
    private readonly eligibility: RotaEligibilityService,
    private readonly views: RotaViewService,
  ) {}

  async staff(user: RequestUser, careHomeId: string): Promise<RotaStaffOption[]> {
    this.access.assertHome(user, 'rota:view', careHomeId);
    return this.eligibility.staff(user.organisationId as string, careHomeId);
  }

  async list(user: RequestUser, query: ListShiftsDto): Promise<Paginated<RotaShiftView>> {
    return this.page(user, query, { ...this.access.homeFilter(user, 'rota:view'), ...(query.userId ? { userId: query.userId } : {}) });
  }

  /** The person's own published shifts. Drafts are not theirs to see yet. */
  async mine(user: RequestUser, query: ListShiftsDto): Promise<Paginated<RotaShiftView>> {
    return this.page(user, query, { userId: user.id, status: 'PUBLISHED' as const }, 'asc');
  }

  async create(user: RequestUser, dto: CreateShiftsDto): Promise<RotaShiftsSaved> {
    await this.requireHome(user, 'rota:create', dto.careHomeId);
    await this.checkDetails(user, dto.careHomeId, dto);
    const until = dto.repeatUntil ?? dto.date;
    const dates = datesBetween(dto.date, until, dto.repeatUntil ? dto.weekdays : undefined);
    if (!dates.length || dates.length > ROTA_MAXIMUM_RANGE_DAYS) throw new BadRequestException(`Choose between 1 and ${ROTA_MAXIMUM_RANGE_DAYS} days.`);
    const seriesId = dates.length > 1 ? randomUUID() : null;
    const people = dto.userIds?.length ? dto.userIds : [null];
    const derived = await this.derivedFromResidents(dto, people.filter((id): id is string => !!id));
    const skipped: string[] = [];
    let created = 0;
    for (const userId of people) {
      for (const date of dates) {
        const period = shiftPeriod(date, dto.startTime, dto.endTime);
        const problem = userId ? await this.eligibility.blocker(user.organisationId as string, dto.careHomeId, userId, { date, ...period }, derived.requiredSkills) : null;
        if (problem) {
          skipped.push(`${date}: ${problem}`);
          continue;
        }
        await this.prisma.rotaShift.create({ data: { ...this.data(dto), ...derived, ...period, organisationId: user.organisationId as string, careHomeId: dto.careHomeId, userId, shiftDate: new Date(date), seriesId, createdById: user.id } });
        created++;
      }
    }
    if (!created) throw new ConflictException(skipped.slice(0, 5).join(' '));
    await this.auditLog.record(user, { action: 'rota.shifts.created', entityType: SHIFT_ENTITY, entityId: seriesId ?? dto.careHomeId, careHomeId: dto.careHomeId, metadata: { created, date: dto.date, until } });
    return { created, skipped };
  }

  async update(user: RequestUser, id: string, dto: UpdateShiftDto): Promise<RotaShiftView> {
    const row = await this.require(user, id, 'rota:edit');
    if (row.status === 'CANCELLED') throw new ConflictException('A cancelled shift cannot be changed.');
    await this.refuseIfAttended(id);
    await this.checkDetails(user, row.careHomeId, dto);
    const period = shiftPeriod(dto.date, dto.startTime, dto.endTime);
    if (dto.userId) {
      const problem = await this.eligibility.blocker(row.organisationId, row.careHomeId, dto.userId, { date: dto.date, ...period }, dto.requiredSkills ?? [], id);
      if (problem) throw new ConflictException(problem);
    }
    const updated = await this.prisma.rotaShift.update({ where: { id }, data: { ...this.data(dto), ...period, shiftDate: new Date(dto.date), userId: dto.userId ?? null } });
    if (row.status === 'PUBLISHED') await this.tell(row.organisationId, [row.userId, updated.userId], 'Your schedule has changed', dto.date, row.careHomeId);
    await this.auditLog.record(user, { action: 'rota.shift.updated', entityType: SHIFT_ENTITY, entityId: id, careHomeId: row.careHomeId, metadata: { from: row.userId, to: updated.userId } });
    return this.views.one(updated);
  }

  /** Gives a shift to someone, for example when arranging cover. */
  async assign(user: RequestUser, id: string, userId: string): Promise<RotaShiftView> {
    const row = await this.require(user, id, 'rota:edit');
    if (row.status === 'CANCELLED') throw new ConflictException('A cancelled shift cannot be changed.');
    await this.refuseIfAttended(id);
    const problem = await this.eligibility.blocker(row.organisationId, row.careHomeId, userId, { date: row.shiftDate.toISOString().slice(0, 10), startAt: row.startAt, endAt: row.endAt }, row.requiredSkills, id);
    if (problem) throw new ConflictException(problem);
    const updated = await this.prisma.rotaShift.update({ where: { id }, data: { userId } });
    if (row.status === 'PUBLISHED') await this.tell(row.organisationId, [row.userId, userId], 'Your schedule has changed', row.shiftDate.toISOString().slice(0, 10), row.careHomeId);
    await this.auditLog.record(user, { action: 'rota.shift.reassigned', entityType: SHIFT_ENTITY, entityId: id, careHomeId: row.careHomeId, metadata: { from: row.userId, to: userId } });
    return this.views.one(updated);
  }

  async cancel(user: RequestUser, id: string): Promise<RotaShiftView> {
    const row = await this.require(user, id, 'rota:edit');
    if (row.status === 'CANCELLED') throw new ConflictException('This shift is already cancelled.');
    await this.refuseIfAttended(id);
    const updated = await this.prisma.rotaShift.update({ where: { id }, data: { status: 'CANCELLED' } });
    if (row.status === 'PUBLISHED') await this.tell(row.organisationId, [row.userId], 'A shift was cancelled', row.shiftDate.toISOString().slice(0, 10), row.careHomeId);
    await this.auditLog.record(user, { action: 'rota.shift.cancelled', entityType: SHIFT_ENTITY, entityId: id, careHomeId: row.careHomeId });
    return this.views.one(updated);
  }

  /** Publishing is the schedule approval: staff see the shifts and are told. */
  async publish(user: RequestUser, dto: ShiftRangeDto): Promise<{ published: number }> {
    await this.requireHome(user, 'rota:approve', dto.careHomeId);
    const where = { organisationId: user.organisationId as string, careHomeId: dto.careHomeId, status: 'DRAFT' as const, shiftDate: { gte: new Date(dto.from), lte: new Date(dto.to) } };
    const rows = await this.prisma.rotaShift.findMany({ where, select: { id: true, userId: true } });
    if (!rows.length) return { published: 0 };
    await this.prisma.rotaShift.updateMany({ where: { id: { in: rows.map((row) => row.id) } }, data: { status: 'PUBLISHED', publishedAt: new Date() } });
    await this.tell(user.organisationId as string, rows.map((row) => row.userId), 'Your schedule has been published', `${dto.from} to ${dto.to}`, dto.careHomeId);
    await this.auditLog.record(user, { action: 'rota.published', entityType: SHIFT_ENTITY, entityId: dto.careHomeId, careHomeId: dto.careHomeId, metadata: { shifts: rows.length, from: dto.from, to: dto.to } });
    return { published: rows.length };
  }

  // ── helpers ───────────────────────────────────────────────────────────────
  private async refuseIfAttended(shiftId: string) {
    if (await this.prisma.attendanceRecord.count({ where: { shiftId } })) throw new ConflictException('Attendance has been recorded for this shift, so it cannot be changed.');
  }

  private async page(user: RequestUser, query: ListShiftsDto, narrow: object, order: 'asc' | 'desc' = 'asc') {
    const where = {
      ...scopeToOrganisation(user.organisationId as string, {}),
      ...enumFilter(query.status, ['DRAFT', 'PUBLISHED', 'CANCELLED'], 'status'),
      ...(query.careHomeId ? { careHomeId: query.careHomeId } : {}),
      ...(query.shiftType ? { shiftType: query.shiftType } : {}),
      ...(query.unfilled === 'true' ? { userId: null } : {}),
      ...(query.from || query.to ? { shiftDate: { ...(query.from ? { gte: new Date(query.from) } : {}), ...(query.to ? { lte: new Date(query.to) } : {}) } } : {}),
      AND: [narrow],
    };
    const [rows, total] = await Promise.all([
      this.prisma.rotaShift.findMany({ where, orderBy: [{ startAt: order }], skip: query.skip, take: query.limit }),
      this.prisma.rotaShift.count({ where }),
    ]);
    return Pagination.of(await this.views.many(rows), total, query) as unknown as Paginated<RotaShiftView>;
  }

  /**
   * Skills and residents are not typed in. The skills come from the home's minimum staffing for that kind of shift, set up
   * under Schedule setup, and the residents are those the rostered carers are assigned to under Staff allocation.
   */
  private async derivedFromResidents(dto: CreateShiftsDto, userIds: string[]): Promise<{ requiredSkills: string[]; residentIds: string[] }> {
    const [requirements, assignments] = await Promise.all([
      this.prisma.staffingRequirement.findMany({ where: { careHomeId: dto.careHomeId, shiftType: dto.shiftType, ...(dto.departmentId ? { departmentId: dto.departmentId } : {}) }, select: { requiredSkills: true } }),
      userIds.length ? this.prisma.careAssignment.findMany({ where: { careHomeId: dto.careHomeId, userId: { in: userIds }, startsOn: { lte: new Date(dto.date) }, OR: [{ endsOn: null }, { endsOn: { gte: new Date(dto.date) } }] }, select: { residentId: true } }) : Promise.resolve([]),
    ]);
    return {
      requiredSkills: [...new Set([...(dto.requiredSkills ?? []), ...requirements.flatMap((row) => row.requiredSkills)].map((skill) => skill.trim()).filter(Boolean))],
      residentIds: [...new Set([...(dto.residentIds ?? []), ...assignments.map((row) => row.residentId)])],
    };
  }

  private data(dto: ShiftDetailsDto) {
    return { departmentId: dto.departmentId ?? null, startTime: dto.startTime, endTime: dto.endTime, breakMinutes: dto.breakMinutes, shiftType: dto.shiftType, requiredSkills: (dto.requiredSkills ?? []).map((skill) => skill.trim()).filter(Boolean), residentIds: dto.residentIds ?? [], staffRequired: dto.staffRequired ?? 1, notes: dto.notes?.trim() || null };
  }

  private async checkDetails(user: RequestUser, careHomeId: string, dto: ShiftDetailsDto) {
    if (dto.departmentId && !(await this.prisma.department.count({ where: { id: dto.departmentId, careHomeId } }))) throw new BadRequestException('That department is not in this home.');
    if (!dto.residentIds?.length) return;
    // Linking residents gives the person on shift access to their care, so it needs the right to assign care.
    this.access.assertHome(user, 'clinical:assign', careHomeId);
    if ((await this.prisma.resident.count({ where: { id: { in: dto.residentIds }, careHomeId, organisationId: user.organisationId as string } })) !== dto.residentIds.length) throw new BadRequestException('Every resident must live in this home.');
  }

  private async requireHome(user: RequestUser, key: 'rota:create' | 'rota:approve', careHomeId: string) {
    this.access.assertHome(user, key, careHomeId);
    if (!(await this.prisma.careHome.count({ where: { id: careHomeId, organisationId: user.organisationId as string } }))) throw new NotFoundException('Care home not found.');
  }

  async require(user: RequestUser, id: string, key: 'rota:edit' | 'rota:view'): Promise<RotaShift> {
    const row = await this.prisma.rotaShift.findFirst({ where: { ...scopeToOrganisation(user.organisationId as string, { id }), ...this.access.homeFilter(user, key) } });
    if (!row) throw new NotFoundException('Shift not found.');
    return row;
  }

  private async tell(organisationId: string, userIds: Array<string | null>, title: string, detail: string, careHomeId: string) {
    const ids = [...new Set(userIds.filter((id): id is string => !!id))];
    if (ids.length) await this.notifications.notify(organisationId, ids, { type: 'rota.changed', title, body: detail, link: `/rota/my-schedule/?home=${careHomeId}` });
  }
}
