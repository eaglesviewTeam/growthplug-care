import { BadRequestException, ConflictException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService, type ShiftRequest } from '@growthplug-care/db';
import { STAFF_REQUEST_STATUSES, type AvailabilityView, type Paginated, type RequestUser, type RotaShiftView, type RotaStaffOption, type ShiftRequestKind, type ShiftRequestView } from '@growthplug-care/shared-types';
import { AccessService } from '../access/access.service';
import { AuditService } from '../audit/audit.service';
import { Pagination } from '../common/dto/pagination.dto';
import { enumFilter, scopeToOrganisation } from '../common/helpers/organisation-scope.helper';
import { AvailabilityDto, CreateShiftRequestDto, DecideStaffRequestDto, ListStaffRequestsDto, RotaHomeRangeDto } from './dto/rota-staffing.dto';
import { RotaEligibilityService } from './rota-eligibility.service';
import { RotaHomeService } from './rota-home.service';
import { RotaViewService } from './rota-view.service';

const ENTITY = 'ShiftRequest';
const SCHEDULE_LINK = '/rota/my-schedule/';

/** What staff ask for. They never change a published schedule themselves: a manager decides. */
@Injectable()
export class RotaRequestsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly access: AccessService,
    private readonly auditLog: AuditService,
    private readonly homes: RotaHomeService,
    private readonly eligibility: RotaEligibilityService,
    private readonly views: RotaViewService,
  ) {}

  async setAvailability(user: RequestUser, dto: AvailabilityDto): Promise<{ saved: true }> {
    await this.homes.require(user, 'rota:submit', dto.careHomeId);
    const date = new Date(dto.date);
    const data = { isAvailable: dto.isAvailable, note: dto.note?.trim() || null };
    await this.prisma.staffAvailability.upsert({ where: { userId_careHomeId_date: { userId: user.id, careHomeId: dto.careHomeId, date } }, create: { ...data, date, userId: user.id, careHomeId: dto.careHomeId, organisationId: user.organisationId as string }, update: data });
    return { saved: true };
  }

  async availability(user: RequestUser, query: RotaHomeRangeDto, ownOnly: boolean): Promise<AvailabilityView[]> {
    await this.homes.require(user, ownOnly ? 'rota:submit' : 'rota:view', query.careHomeId);
    const rows = await this.prisma.staffAvailability.findMany({
      where: { ...scopeToOrganisation(user.organisationId as string, { careHomeId: query.careHomeId }), date: { gte: new Date(query.from), lte: new Date(query.to) }, ...(ownOnly ? { userId: user.id } : {}) },
      orderBy: [{ date: 'asc' }], take: 1000,
    });
    const names = await this.views.userNames(rows.map((row) => row.userId));
    return rows.map((row) => ({ userId: row.userId, userName: names.get(row.userId) ?? 'Unknown', date: row.date.toISOString().slice(0, 10), isAvailable: row.isAvailable, note: row.note }));
  }

  async colleagues(user: RequestUser, careHomeId: string): Promise<RotaStaffOption[]> {
    await this.homes.require(user, 'rota:submit', careHomeId);
    return (await this.eligibility.staff(user.organisationId as string, careHomeId)).filter((person) => person.id !== user.id);
  }

  /** Published shifts nobody has yet, in the homes where the person works. */
  async openShifts(user: RequestUser): Promise<RotaShiftView[]> {
    const rows = await this.prisma.rotaShift.findMany({ where: { ...scopeToOrganisation(user.organisationId as string, {}), ...this.access.homeFilter(user, 'rota:submit'), status: 'PUBLISHED', userId: null, startAt: { gt: new Date() } }, orderBy: { startAt: 'asc' }, take: 50 });
    // Resident links are not the business of someone who is only considering the shift.
    return (await this.views.many(rows)).map((view) => ({ ...view, residentIds: [] }));
  }

  async create(user: RequestUser, shiftId: string, dto: CreateShiftRequestDto): Promise<ShiftRequestView> {
    const organisationId = user.organisationId as string;
    const shift = await this.prisma.rotaShift.findFirst({ where: { ...scopeToOrganisation(organisationId, { id: shiftId }), ...this.access.homeFilter(user, 'rota:submit'), status: 'PUBLISHED' } });
    const mayAsk = shift && (dto.kind === 'SWAP' ? shift.userId === user.id : shift.userId === null);
    if (!shift || !mayAsk) throw new NotFoundException('Shift not found.');
    if (shift.startAt <= new Date()) throw new ConflictException('That shift has already started.');
    if (dto.proposedUserId && (dto.kind !== 'SWAP' || !(await this.colleagues(user, shift.careHomeId)).some((person) => person.id === dto.proposedUserId))) throw new BadRequestException('Choose a colleague who works in this home.');
    if (await this.prisma.shiftRequest.count({ where: { shiftId, requestedById: user.id, status: 'PENDING' } })) throw new ConflictException('You have already asked about this shift.');
    const row = await this.prisma.shiftRequest.create({ data: { organisationId, careHomeId: shift.careHomeId, shiftId, kind: dto.kind, requestedById: user.id, proposedUserId: dto.proposedUserId ?? null, note: dto.note?.trim() || null } });
    await this.homes.tellManagers(organisationId, shift.careHomeId, 'A shift request is waiting', shift.shiftDate.toISOString().slice(0, 10), '/rota/requests/', user.id);
    await this.auditLog.record(user, { action: 'rota.request.made', entityType: ENTITY, entityId: row.id, careHomeId: shift.careHomeId, metadata: { kind: dto.kind } });
    return (await this.many([row]))[0];
  }

  list(user: RequestUser, query: ListStaffRequestsDto) {
    return this.page(user, query, this.access.homeFilter(user, 'rota:view'));
  }

  mine(user: RequestUser, query: ListStaffRequestsDto) {
    return this.page(user, query, { requestedById: user.id });
  }

  async decide(user: RequestUser, id: string, dto: DecideStaffRequestDto): Promise<ShiftRequestView> {
    const row = await this.prisma.shiftRequest.findFirst({ where: { ...scopeToOrganisation(user.organisationId as string, { id }), ...this.access.homeFilter(user, 'rota:approve') } });
    if (!row) throw new NotFoundException('Request not found.');
    if (row.requestedById === user.id) throw new ForbiddenException('Someone else must decide your own request.');
    if (row.status !== 'PENDING') throw new ConflictException('This has already been decided.');
    if (dto.decision === 'REJECT' && !dto.note?.trim()) throw new BadRequestException('Say why it is declined.');
    const takerId = dto.decision === 'APPROVE' ? await this.move(row, dto.userId) : null;
    const updated = await this.prisma.shiftRequest.update({ where: { id }, data: { status: dto.decision === 'APPROVE' ? 'APPROVED' : 'REJECTED', decidedById: user.id, decidedAt: new Date(), decisionNote: dto.note?.trim() || null } });
    await this.homes.tell(row.organisationId, [row.requestedById], 'Your shift request has been decided', '', SCHEDULE_LINK);
    if (takerId && takerId !== row.requestedById) await this.homes.tell(row.organisationId, [takerId], 'Your schedule has changed', '', SCHEDULE_LINK);
    await this.auditLog.record(user, { action: 'rota.request.decided', entityType: ENTITY, entityId: id, careHomeId: row.careHomeId, metadata: { status: updated.status, assignedTo: takerId } });
    return (await this.many([updated]))[0];
  }

  /** Carries out an approved request. Returns who now has the shift; null means it is unfilled. */
  private async move(row: ShiftRequest, chosen?: string): Promise<string | null> {
    const shift = await this.prisma.rotaShift.findFirst({ where: { id: row.shiftId, organisationId: row.organisationId, status: 'PUBLISHED' } });
    const stillTrue = shift && (row.kind === 'SWAP' ? shift.userId === row.requestedById : shift.userId === null);
    if (!shift || !stillTrue) throw new ConflictException('The schedule has changed since this was asked.');
    const takerId = row.kind === 'EXTRA' ? row.requestedById : chosen ?? row.proposedUserId;
    if (takerId === row.requestedById && row.kind === 'SWAP') throw new BadRequestException('Choose someone else, or leave the shift unfilled.');
    if (takerId) {
      const problem = await this.eligibility.blocker(row.organisationId, row.careHomeId, takerId, { date: shift.shiftDate.toISOString().slice(0, 10), startAt: shift.startAt, endAt: shift.endAt }, shift.requiredSkills, shift.id);
      if (problem) throw new ConflictException(problem);
    }
    await this.prisma.rotaShift.update({ where: { id: shift.id }, data: { userId: takerId ?? null } });
    return takerId ?? null;
  }

  private async page(user: RequestUser, query: ListStaffRequestsDto, narrow: object): Promise<Paginated<ShiftRequestView>> {
    const where = { ...scopeToOrganisation(user.organisationId as string, {}), ...enumFilter(query.status, STAFF_REQUEST_STATUSES, 'status'), ...(query.careHomeId ? { careHomeId: query.careHomeId } : {}), AND: [narrow] };
    const [rows, total] = await Promise.all([
      this.prisma.shiftRequest.findMany({ where: where as never, orderBy: { createdAt: 'desc' }, skip: query.skip, take: query.limit }),
      this.prisma.shiftRequest.count({ where: where as never }),
    ]);
    return Pagination.of(await this.many(rows), total, query) as unknown as Paginated<ShiftRequestView>;
  }

  private async many(rows: ShiftRequest[]): Promise<ShiftRequestView[]> {
    if (!rows.length) return [];
    const shifts = await this.views.many(await this.prisma.rotaShift.findMany({ where: { id: { in: rows.map((row) => row.shiftId) }, organisationId: rows[0].organisationId } }));
    const byId = new Map(shifts.map((shift) => [shift.id, shift]));
    const names = await this.views.userNames(rows.flatMap((row) => [row.requestedById, row.proposedUserId]));
    return rows.filter((row) => byId.has(row.shiftId)).map((row) => ({
      id: row.id, kind: row.kind as ShiftRequestKind, status: row.status, requestedById: row.requestedById, requestedByName: names.get(row.requestedById) ?? 'Unknown', proposedUserId: row.proposedUserId,
      proposedUserName: row.proposedUserId ? names.get(row.proposedUserId) ?? 'Unknown' : null, note: row.note, decisionNote: row.decisionNote, createdAt: row.createdAt.toISOString(), shift: { ...(byId.get(row.shiftId) as RotaShiftView), residentIds: [] },
    }));
  }
}
