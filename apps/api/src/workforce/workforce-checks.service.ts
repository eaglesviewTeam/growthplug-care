import { BadRequestException, Injectable } from '@nestjs/common';
import { PrismaService } from '@growthplug-care/db';
import { STAFF_CHECK_TYPES, type Paginated, type RequestUser, type StaffCheckRow, type StaffCheckType } from '@growthplug-care/shared-types';
import { startOfUtcDay } from '@growthplug-care/shared-utils';
import { AuditService } from '../audit/audit.service';
import { Pagination } from '../common/dto/pagination.dto';
import { scopeToOrganisation } from '../common/helpers/organisation-scope.helper';
import { ListStaffChecksDto, SaveStaffCheckDto } from './dto/staff-check.dto';
import { toCheckRow } from './helpers/staff-check.helper';
import { WorkforcePeopleService } from './workforce-people.service';

/** Who has had which pre-employment checks, and when each falls out of date. */
@Injectable()
export class WorkforceChecksService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly people: WorkforcePeopleService,
    private readonly audit: AuditService,
  ) {}

  async list(user: RequestUser, query: ListStaffChecksDto): Promise<Paginated<StaffCheckRow>> {
    const and: object[] = [await this.people.visibleTo(user, 'workforce:view')];
    if (query.careHomeId) and.push(await this.people.membershipFilter([query.careHomeId]));
    const where = { ...scopeToOrganisation(user.organisationId), accountStatus: { not: 'DEACTIVATED' as const }, AND: and };
    const [users, total] = await Promise.all([
      this.prisma.user.findMany({ where, select: { id: true, displayName: true, jobTitle: true }, orderBy: { displayName: 'asc' }, skip: query.skip, take: query.limit }),
      this.prisma.user.count({ where }),
    ]);
    const stored = await this.prisma.staffCheck.findMany({ where: { organisationId: user.organisationId, userId: { in: users.map((row) => row.id) } } });
    const today = startOfUtcDay();
    return Pagination.of(users.map((person) => toCheckRow(person, stored.filter((row) => row.userId === person.id), today)), total, query) as unknown as Paginated<StaffCheckRow>;
  }

  async save(user: RequestUser, userId: string, checkType: string, dto: SaveStaffCheckDto): Promise<StaffCheckRow> {
    if (!(STAFF_CHECK_TYPES as readonly string[]).includes(checkType)) throw new BadRequestException('That is not a kind of check.');
    const { row } = await this.people.require(user, 'workforce:create', userId);
    if (dto.completedOn && dto.expiresOn && dto.expiresOn < dto.completedOn) throw new BadRequestException('The check cannot run out before it was done.');
    if (dto.status === 'CLEARED' && !dto.completedOn) throw new BadRequestException('Say when the check was done.');
    const data = { status: dto.status, completedOn: dto.completedOn ? new Date(dto.completedOn) : null, expiresOn: dto.expiresOn ? new Date(dto.expiresOn) : null, reference: dto.reference?.trim() || null, note: dto.note?.trim() || null, recordedById: user.id };
    await this.prisma.staffCheck.upsert({ where: { userId_checkType: { userId, checkType } }, create: { organisationId: user.organisationId, userId, checkType, ...data }, update: data });
    await this.audit.record(user, { action: 'workforce.check.saved', entityType: 'StaffCheck', entityId: userId, metadata: { checkType: checkType as StaffCheckType, status: dto.status } });
    const stored = await this.prisma.staffCheck.findMany({ where: { organisationId: user.organisationId, userId } });
    return toCheckRow({ id: row.id, displayName: row.displayName, jobTitle: row.jobTitle ?? null }, stored, startOfUtcDay());
  }
}
