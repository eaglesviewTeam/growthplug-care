import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '@growthplug-care/db';
import { careClock, type CareAssignmentView, type CarerOption, type Paginated, type RequestUser } from '@growthplug-care/shared-types';
import { AccessService } from '../access/access.service';
import { AuditService } from '../audit/audit.service';
import { Pagination } from '../common/dto/pagination.dto';
import { scopeToOrganisation } from '../common/helpers/organisation-scope.helper';
import { NotificationsService } from '../notifications/notifications.service';
import { CareResidentService } from './care-resident.service';
import { CARE_ACCESS_ACTIONS, PLANNABLE_RESIDENT_STATUSES } from './constants/care.constants';
import { CreateAssignmentsDto, ListAssignmentsDto } from './dto/care-daily.dto';
import { residentName } from './helpers/care.mapper';

const today = () => new Date(careClock(new Date()).date);

/** Which carers are responsible for which residents. A carer may have several residents and a resident several carers. */
@Injectable()
export class CareAssignmentsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly access: AccessService,
    private readonly auditLog: AuditService,
    private readonly notifications: NotificationsService,
    private readonly residents: CareResidentService,
  ) {}

  /** People who can record care in the home. */
  async carers(user: RequestUser, careHomeId: string): Promise<CarerOption[]> {
    this.access.assertHome(user, 'clinical:assign', careHomeId);
    const ids = await this.access.usersWithPermission(user.organisationId as string, 'clinical:create', careHomeId);
    const rows = await this.prisma.user.findMany({ where: { id: { in: ids } }, select: { id: true, displayName: true }, orderBy: { displayName: 'asc' } });
    return rows.map((row) => ({ id: row.id, name: row.displayName }));
  }

  async list(user: RequestUser, query: ListAssignmentsDto): Promise<Paginated<CareAssignmentView>> {
    const search = query.search?.trim();
    const matching = search
      ? await this.prisma.resident.findMany({ where: { organisationId: user.organisationId as string, OR: [{ firstName: { contains: search, mode: 'insensitive' } }, { lastName: { contains: search, mode: 'insensitive' } }] }, select: { id: true } })
      : null;
    const where = {
      ...scopeToOrganisation(user.organisationId as string, {}),
      ...this.access.homeFilter(user, 'clinical:assign'),
      ...(query.careHomeId ? { careHomeId: query.careHomeId } : {}),
      ...(query.userId ? { userId: query.userId } : {}),
      ...(query.residentId ? { residentId: query.residentId } : {}),
      ...(matching ? { residentId: { in: matching.map((row) => row.id) } } : {}),
      AND: [{ OR: [{ endsOn: null }, { endsOn: { gte: today() } }] }],
    };
    const [rows, total] = await Promise.all([
      this.prisma.careAssignment.findMany({ where, orderBy: [{ createdAt: 'desc' }], skip: query.skip, take: query.limit }),
      this.prisma.careAssignment.count({ where }),
    ]);
    const [names, people] = await Promise.all([
      this.residents.userNames(rows.map((row) => row.userId)),
      this.prisma.resident.findMany({ where: { id: { in: rows.map((row) => row.residentId) } }, select: { id: true, firstName: true, lastName: true, careHome: { select: { name: true } } } }),
    ]);
    const byId = new Map(people.map((row) => [row.id, row]));
    const data = rows.map((row) => {
      const resident = byId.get(row.residentId);
      return { id: row.id, residentId: row.residentId, residentName: resident ? residentName(resident) : 'Unknown', careHomeName: resident?.careHome.name ?? '', userId: row.userId, userName: names.get(row.userId) ?? 'Unknown', startsOn: row.startsOn.toISOString().slice(0, 10), endsOn: row.endsOn?.toISOString().slice(0, 10) ?? null };
    });
    return Pagination.of(data, total, query) as unknown as Paginated<CareAssignmentView>;
  }

  /** Assigns one carer to several residents at once; residents they already have are left alone. */
  async create(user: RequestUser, dto: CreateAssignmentsDto): Promise<{ assigned: number }> {
    const startsOn = dto.startsOn ? new Date(dto.startsOn.slice(0, 10)) : today();
    const endsOn = dto.endsOn ? new Date(dto.endsOn.slice(0, 10)) : null;
    if (endsOn && (endsOn < startsOn || endsOn < today())) throw new BadRequestException('The end date must be today or later, and not before the start.');
    const residents = await Promise.all(dto.residentIds.map((id) => this.residents.require(user, id, 'clinical:assign', PLANNABLE_RESIDENT_STATUSES)));
    for (const careHomeId of new Set(residents.map((row) => row.careHomeId))) {
      const carers = await this.access.usersWithPermission(user.organisationId as string, 'clinical:create', careHomeId);
      if (!carers.includes(dto.userId)) throw new BadRequestException('That person cannot record care in this home.');
    }
    const current = await this.prisma.careAssignment.findMany({ where: { userId: dto.userId, residentId: { in: dto.residentIds }, OR: [{ endsOn: null }, { endsOn: { gte: startsOn } }] }, select: { residentId: true } });
    const already = new Set(current.map((row) => row.residentId));
    const fresh = residents.filter((row) => !already.has(row.id));
    if (fresh.length) {
      await this.prisma.careAssignment.createMany({ data: fresh.map((row) => ({ organisationId: row.organisationId, careHomeId: row.careHomeId, residentId: row.id, userId: dto.userId, startsOn, endsOn, assignedById: user.id })) });
      await this.notifications.notify(user.organisationId as string, [dto.userId], { type: 'care.assigned', title: 'Residents have been assigned to you', body: `${fresh.length} new`, link: '/care/my-day/' });
      for (const row of fresh) await this.residents.log(user, row.id, CARE_ACCESS_ACTIONS.carerChanged, 'assigned');
      await this.auditLog.record(user, { action: 'care.assignment.created', entityType: 'CareAssignment', entityId: dto.userId, careHomeId: fresh[0].careHomeId, metadata: { residents: fresh.length } });
    }
    return { assigned: fresh.length };
  }

  /** Ends from today, so the carer loses access straight away and the history stays. */
  async end(user: RequestUser, id: string): Promise<{ ended: true }> {
    const row = await this.prisma.careAssignment.findFirst({ where: { ...scopeToOrganisation(user.organisationId as string, { id }), ...this.access.homeFilter(user, 'clinical:assign') } });
    if (!row) throw new NotFoundException('Assignment not found.');
    const yesterday = new Date(today().getTime() - 86_400_000);
    if (row.endsOn && row.endsOn <= yesterday) throw new ConflictException('This assignment has already ended.');
    await this.prisma.careAssignment.update({ where: { id }, data: { endsOn: yesterday } });
    await this.residents.log(user, row.residentId, CARE_ACCESS_ACTIONS.carerChanged, 'ended');
    await this.auditLog.record(user, { action: 'care.assignment.ended', entityType: 'CareAssignment', entityId: id, careHomeId: row.careHomeId });
    return { ended: true };
  }
}
