import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '@growthplug-care/db';
import type { Paginated, RegionView, RequestUser } from '@growthplug-care/shared-types';
import { AuditService } from '../audit/audit.service';
import { Pagination, PaginationOptionsDto } from '../common/dto/pagination.dto';
import { CreatorHelper } from '../common/helpers/creator.helper';
import { enumFilter, scopeToOrganisation, searchFilter } from '../common/helpers/organisation-scope.helper';
import { PERSON_SELECT, toPersonSummary } from '../common/helpers/person-summary.helper';
import { assertUsersBelongToOrganisation } from '../common/helpers/user-reference.helper';
import { RECORD_STATUSES } from '@growthplug-care/shared-types';
import { CreateRegionDto, UpdateRegionDto } from './dto/region.dto';

const INCLUDE = { manager: { select: PERSON_SELECT }, _count: { select: { careHomes: true } } } as const;

@Injectable()
export class RegionsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  async list(user: RequestUser, query: PaginationOptionsDto): Promise<Paginated<RegionView>> {
    const orgWide = user.access.organisation.includes('region:view');
    const visibleRegionIds = orgWide
      ? null
      : (await this.prisma.careHome.findMany({ where: scopeToOrganisation(user.organisationId, { id: { in: Object.keys(user.access.homes) } }), select: { regionId: true } }))
          .map((home) => home.regionId)
          .filter(Boolean);
    const where = {
      ...scopeToOrganisation(user.organisationId),
      ...(visibleRegionIds ? { id: { in: visibleRegionIds } } : {}),
      ...searchFilter(query.search, ['name', 'code']),
      ...enumFilter(query.status, RECORD_STATUSES, 'status'),
    };
    const [rows, total] = await Promise.all([
      this.prisma.region.findMany({ where, include: INCLUDE, orderBy: { name: 'asc' }, skip: query.skip, take: query.limit }),
      this.prisma.region.count({ where }),
    ]);
    return Pagination.of(rows.map(toView), total, query) as unknown as Paginated<RegionView>;
  }

  async create(user: RequestUser, dto: CreateRegionDto): Promise<RegionView> {
    await assertUsersBelongToOrganisation(this.prisma, user.organisationId, [dto.managerId]);
    const code = dto.code.toUpperCase();
    if (await this.prisma.region.findFirst({ where: scopeToOrganisation(user.organisationId, { code }) })) {
      throw new ConflictException('A region with this code already exists.');
    }
    const row = await this.prisma.region.create({
      data: { ...dto, code, organisationId: user.organisationId, createdBy: CreatorHelper.resolve(user) },
      include: INCLUDE,
    });
    await this.audit.record(user, { action: 'region.created', entityType: 'Region', entityId: row.id });
    return toView(row);
  }

  async update(user: RequestUser, id: string, dto: UpdateRegionDto): Promise<RegionView> {
    await this.require(user.organisationId, id);
    if (dto.managerId) await assertUsersBelongToOrganisation(this.prisma, user.organisationId, [dto.managerId]);
    const row = await this.prisma.region.update({
      where: { id },
      data: { ...dto, updatedBy: CreatorHelper.resolve(user) },
      include: INCLUDE,
    });
    await this.audit.record(user, { action: 'region.updated', entityType: 'Region', entityId: id });
    return toView(row);
  }

  async archive(user: RequestUser, id: string): Promise<void> {
    await this.require(user.organisationId, id);
    await this.prisma.region.update({ where: { id }, data: { status: 'INACTIVE', updatedBy: CreatorHelper.resolve(user) } });
    await this.audit.record(user, { action: 'region.archived', entityType: 'Region', entityId: id });
  }

  private async require(organisationId: string, id: string) {
    const row = await this.prisma.region.findFirst({ where: scopeToOrganisation(organisationId, { id }) });
    if (!row) throw new NotFoundException('Region not found.');
    return row;
  }
}

function toView(row: any): RegionView {
  return {
    id: row.id,
    organisationId: row.organisationId,
    name: row.name,
    code: row.code,
    description: row.description,
    managerId: row.managerId,
    manager: toPersonSummary(row.manager),
    status: row.status,
    careHomeCount: row._count?.careHomes,
    createdAt: row.createdAt.toISOString(),
  };
}
