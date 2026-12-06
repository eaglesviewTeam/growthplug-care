import { BadRequestException, ConflictException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService, type StaffAbsence } from '@growthplug-care/db';
import { ABSENCE_TYPE_LABELS, STAFF_REQUEST_STATUSES, hasPermission, type AbsenceType, type AbsenceView, type Paginated, type RequestUser } from '@growthplug-care/shared-types';
import { AccessService } from '../access/access.service';
import { AuditService } from '../audit/audit.service';
import { Pagination } from '../common/dto/pagination.dto';
import { enumFilter, scopeToOrganisation } from '../common/helpers/organisation-scope.helper';
import { CreateAbsenceDto, DecideStaffRequestDto, ListStaffRequestsDto } from './dto/rota-staffing.dto';
import { RotaEligibilityService } from './rota-eligibility.service';
import { RotaHomeService } from './rota-home.service';
import { RotaViewService } from './rota-view.service';

const ENTITY = 'StaffAbsence';
const REQUESTS_LINK = '/rota/requests/';

/** Leave and sickness: reported by the person or a manager, decided by a manager, and checked against the schedule. */
@Injectable()
export class RotaAbsencesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly access: AccessService,
    private readonly auditLog: AuditService,
    private readonly homes: RotaHomeService,
    private readonly eligibility: RotaEligibilityService,
    private readonly views: RotaViewService,
  ) {}

  list(user: RequestUser, query: ListStaffRequestsDto) {
    return this.page(user, query, { ...this.access.homeFilter(user, 'rota:view'), ...(query.userId ? { userId: query.userId } : {}) });
  }

  mine(user: RequestUser, query: ListStaffRequestsDto) {
    return this.page(user, query, { userId: user.id });
  }

  async create(user: RequestUser, dto: CreateAbsenceDto): Promise<AbsenceView> {
    const organisationId = user.organisationId as string;
    const userId = dto.userId ?? user.id;
    const forSomeoneElse = userId !== user.id;
    await this.homes.require(user, forSomeoneElse ? 'rota:approve' : 'rota:submit', dto.careHomeId);
    if (forSomeoneElse && !(await this.eligibility.staff(organisationId, dto.careHomeId)).some((person) => person.id === userId)) throw new BadRequestException('That person is not active in this home.');
    if (dto.endsOn < dto.startsOn) throw new BadRequestException('The absence ends before it starts.');
    if (dto.type === 'OTHER') {
      const allowed = (await this.homes.settings(dto.careHomeId)).otherAbsenceTypes;
      if (!dto.otherType?.trim()) throw new BadRequestException('Say what kind of absence this is.');
      if (allowed.length && !allowed.includes(dto.otherType.trim())) throw new BadRequestException('Choose one of the home\'s absence types.');
    }
    const startsOn = new Date(dto.startsOn);
    const endsOn = new Date(dto.endsOn);
    if (await this.prisma.staffAbsence.count({ where: { organisationId, userId, status: { in: ['PENDING', 'APPROVED'] }, startsOn: { lte: endsOn }, endsOn: { gte: startsOn } } })) throw new ConflictException('There is already an absence covering some of those dates.');
    // A manager recording someone else's absence is the decision itself.
    const decided = forSomeoneElse ? { status: 'APPROVED' as const, decidedById: user.id, decidedAt: new Date() } : {};
    const row = await this.prisma.staffAbsence.create({ data: { organisationId, careHomeId: dto.careHomeId, userId, type: dto.type, otherType: dto.type === 'OTHER' ? dto.otherType?.trim() : null, startsOn, endsOn, note: dto.note?.trim() || null, requestedById: user.id, ...decided } });
    const view = await this.one(row);
    if (!forSomeoneElse) await this.homes.tellManagers(organisationId, dto.careHomeId, view.affectedShifts ? 'An absence affects the schedule' : 'An absence request is waiting', `${dto.startsOn} to ${dto.endsOn}`, REQUESTS_LINK, user.id);
    await this.auditLog.record(user, { action: 'rota.absence.recorded', entityType: ENTITY, entityId: row.id, careHomeId: dto.careHomeId });
    return view;
  }

  async decide(user: RequestUser, id: string, dto: DecideStaffRequestDto): Promise<AbsenceView> {
    const row = await this.require(user, id, { ...this.access.homeFilter(user, 'rota:approve') });
    if (row.userId === user.id) throw new ForbiddenException('Someone else must decide your own absence.');
    if (row.status !== 'PENDING') throw new ConflictException('This has already been decided.');
    if (dto.decision === 'REJECT' && !dto.note?.trim()) throw new BadRequestException('Say why it is declined.');
    const updated = await this.prisma.staffAbsence.update({ where: { id }, data: { status: dto.decision === 'APPROVE' ? 'APPROVED' : 'REJECTED', decidedById: user.id, decidedAt: new Date(), decisionNote: dto.note?.trim() || null } });
    await this.homes.tell(row.organisationId, [row.userId], 'Your absence request has been decided', row.startsOn.toISOString().slice(0, 10), '/rota/my-schedule/');
    await this.auditLog.record(user, { action: 'rota.absence.decided', entityType: ENTITY, entityId: id, careHomeId: row.careHomeId, metadata: { status: updated.status } });
    return this.one(updated);
  }

  /** People withdraw their own waiting requests; managers may cancel any absence in their homes. */
  async cancel(user: RequestUser, id: string): Promise<AbsenceView> {
    const row = await this.require(user, id, {});
    const manages = hasPermission(user.access, 'rota:approve', row.careHomeId);
    if (!manages && row.userId !== user.id) throw new NotFoundException('Absence not found.');
    if (row.status === 'CANCELLED' || row.status === 'REJECTED') throw new ConflictException('This is no longer open.');
    if (!manages && row.status !== 'PENDING') throw new ConflictException('Ask a manager to cancel an approved absence.');
    const updated = await this.prisma.staffAbsence.update({ where: { id }, data: { status: 'CANCELLED' } });
    await this.auditLog.record(user, { action: 'rota.absence.cancelled', entityType: ENTITY, entityId: id, careHomeId: row.careHomeId });
    return this.one(updated);
  }

  private async require(user: RequestUser, id: string, narrow: object): Promise<StaffAbsence> {
    const row = await this.prisma.staffAbsence.findFirst({ where: { ...scopeToOrganisation(user.organisationId as string, { id }), ...narrow } });
    if (!row) throw new NotFoundException('Absence not found.');
    return row;
  }

  private async page(user: RequestUser, query: ListStaffRequestsDto, narrow: object): Promise<Paginated<AbsenceView>> {
    const where = { ...scopeToOrganisation(user.organisationId as string, {}), ...enumFilter(query.status, STAFF_REQUEST_STATUSES, 'status'), ...(query.careHomeId ? { careHomeId: query.careHomeId } : {}), AND: [narrow] };
    const [rows, total] = await Promise.all([
      this.prisma.staffAbsence.findMany({ where: where as never, orderBy: { startsOn: 'desc' }, skip: query.skip, take: query.limit }),
      this.prisma.staffAbsence.count({ where: where as never }),
    ]);
    return Pagination.of(await this.many(rows), total, query) as unknown as Paginated<AbsenceView>;
  }

  private async many(rows: StaffAbsence[]): Promise<AbsenceView[]> {
    const names = await this.views.userNames(rows.map((row) => row.userId));
    return Promise.all(rows.map(async (row) => ({
      id: row.id, careHomeId: row.careHomeId, userId: row.userId, userName: names.get(row.userId) ?? 'Unknown', type: row.type as AbsenceType,
      typeLabel: row.otherType ?? ABSENCE_TYPE_LABELS[row.type as AbsenceType], startsOn: row.startsOn.toISOString().slice(0, 10), endsOn: row.endsOn.toISOString().slice(0, 10), note: row.note, status: row.status, decisionNote: row.decisionNote,
      affectedShifts: row.status === 'PENDING' || row.status === 'APPROVED' ? await this.prisma.rotaShift.count({ where: { organisationId: row.organisationId, userId: row.userId, status: { not: 'CANCELLED' }, shiftDate: { gte: row.startsOn, lte: row.endsOn } } }) : 0,
    })));
  }

  private async one(row: StaffAbsence): Promise<AbsenceView> {
    return (await this.many([row]))[0];
  }
}
