import { BadRequestException, ConflictException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '@growthplug-care/db';
import type { LicenceView, Paginated, RequestUser } from '@growthplug-care/shared-types';
import { AuditService } from '../audit/audit.service';
import { Pagination } from '../common/dto/pagination.dto';
import { CreatorHelper } from '../common/helpers/creator.helper';
import { enumFilter, scopeToOrganisation, searchFilter } from '../common/helpers/organisation-scope.helper';
import { assertUsersBelongToOrganisation } from '../common/helpers/user-reference.helper';
import { LICENCE_ENTITY, LICENCE_RENEWING_DAYS } from './constants/business.constants';
import { ListLicencesDto, SaveLicenceDto, UpdateLicenceDto } from './dto/business.dto';
import { canActOn, homeOrOrganisationWhere } from './helpers/business-scope.helper';
import { HOME_NAME, toLicenceView } from './helpers/business.mapper';
import { LICENCE_STATUSES } from '@growthplug-care/shared-types';

const DAY = 86_400_000;

/** Software and service licences: seats, cost and when each one renews. No personal data is held. */
@Injectable()
export class BusinessLicencesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly auditLog: AuditService,
  ) {}

  async list(user: RequestUser, query: ListLicencesDto): Promise<Paginated<LicenceView>> {
    const horizon = new Date(new Date().setUTCHours(0, 0, 0, 0) + (LICENCE_RENEWING_DAYS + 1) * DAY);
    const where = {
      ...scopeToOrganisation(user.organisationId),
      ...homeOrOrganisationWhere(user, 'business:view'),
      ...enumFilter(query.status, LICENCE_STATUSES, 'status'),
      ...(query.careHomeId ? { careHomeId: query.careHomeId } : {}),
      ...(query.renewing === 'true' ? { status: 'ACTIVE' as const, renewalDate: { lt: horizon } } : {}),
      ...searchFilter(query.search, ['name', 'vendor']),
    };
    const [rows, total] = await Promise.all([
      this.prisma.itLicence.findMany({ where, include: HOME_NAME, orderBy: [{ renewalDate: { sort: 'asc', nulls: 'last' } }, { name: 'asc' }], skip: query.skip, take: query.limit }),
      this.prisma.itLicence.count({ where }),
    ]);
    const owners = await this.ownerNames(rows.map((row) => row.ownerId));
    return Pagination.of(rows.map((row) => toLicenceView(row, owners, canActOn(user, 'business:edit', row.careHomeId))), total, query) as unknown as Paginated<LicenceView>;
  }

  async create(user: RequestUser, dto: SaveLicenceDto): Promise<LicenceView> {
    if (!canActOn(user, 'business:create', dto.careHomeId ?? null)) throw new ForbiddenException(dto.careHomeId ? 'You do not have access to this care home.' : 'Only organisation-wide finance users can add organisation-wide licences.');
    if (dto.careHomeId && !(await this.prisma.careHome.findFirst({ where: scopeToOrganisation(user.organisationId, { id: dto.careHomeId }), select: { id: true } }))) throw new BadRequestException('That care home does not exist.');
    await assertUsersBelongToOrganisation(this.prisma, user.organisationId, [dto.ownerId]);
    const row = await this.prisma.itLicence.create({
      data: {
        organisationId: user.organisationId,
        careHomeId: dto.careHomeId ?? null,
        name: dto.name.trim(),
        vendor: dto.vendor?.trim() || null,
        seats: dto.seats,
        seatsUsed: dto.seatsUsed ?? 0,
        annualCost: dto.annualCost ?? null,
        renewalDate: dto.renewalDate ? new Date(dto.renewalDate) : null,
        ownerId: dto.ownerId ?? null,
        notes: dto.notes?.trim() || null,
        createdBy: CreatorHelper.resolve(user),
      },
      include: HOME_NAME,
    });
    await this.auditLog.record(user, { action: 'licence.created', entityType: LICENCE_ENTITY, entityId: row.id, careHomeId: row.careHomeId });
    return toLicenceView(row, await this.ownerNames([row.ownerId]), true);
  }

  async update(user: RequestUser, id: string, dto: UpdateLicenceDto): Promise<LicenceView> {
    const row = await this.require(user, id);
    if (!canActOn(user, 'business:edit', row.careHomeId)) throw new ForbiddenException('You do not have access to change this licence.');
    if (row.status === 'CANCELLED') throw new ConflictException('A cancelled licence cannot be changed.');
    await assertUsersBelongToOrganisation(this.prisma, user.organisationId, [dto.ownerId]);
    // Renewing a licence that had lapsed brings it back into date.
    const renewalDate = dto.renewalDate ? new Date(dto.renewalDate) : undefined;
    const reactivate = row.status === 'EXPIRED' && !!renewalDate && renewalDate.getTime() >= new Date().setUTCHours(0, 0, 0, 0);
    const updated = await this.prisma.itLicence.update({
      where: { id },
      data: {
        name: dto.name?.trim(),
        vendor: dto.vendor?.trim(),
        seats: dto.seats,
        seatsUsed: dto.seatsUsed,
        annualCost: dto.annualCost,
        renewalDate,
        ownerId: dto.ownerId,
        notes: dto.notes?.trim(),
        ...(reactivate ? { status: 'ACTIVE' as const } : {}),
        updatedBy: CreatorHelper.resolve(user),
      },
      include: HOME_NAME,
    });
    await this.auditLog.record(user, { action: 'licence.updated', entityType: LICENCE_ENTITY, entityId: id, careHomeId: row.careHomeId });
    return toLicenceView(updated, await this.ownerNames([updated.ownerId]), true);
  }

  async cancel(user: RequestUser, id: string): Promise<void> {
    const row = await this.require(user, id);
    if (!canActOn(user, 'business:edit', row.careHomeId)) throw new ForbiddenException('You do not have access to change this licence.');
    await this.prisma.itLicence.update({ where: { id }, data: { status: 'CANCELLED', updatedBy: CreatorHelper.resolve(user) } });
    await this.auditLog.record(user, { action: 'licence.cancelled', entityType: LICENCE_ENTITY, entityId: id, careHomeId: row.careHomeId });
  }

  private async require(user: RequestUser, id: string) {
    const row = await this.prisma.itLicence.findFirst({ where: { ...scopeToOrganisation(user.organisationId), ...homeOrOrganisationWhere(user, 'business:view'), id } });
    if (!row) throw new NotFoundException('Licence not found.');
    return row;
  }

  private async ownerNames(ids: Array<string | null>): Promise<Map<string, string>> {
    const unique = [...new Set(ids.filter((id): id is string => !!id))];
    if (!unique.length) return new Map();
    const users = await this.prisma.user.findMany({ where: { id: { in: unique } }, select: { id: true, displayName: true } });
    return new Map(users.map((entry) => [entry.id, entry.displayName]));
  }
}
