import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '@growthplug-care/db';
import { HOME_OPERATING_STATUSES, type CareHomeView, type Paginated, type RequestUser } from '@growthplug-care/shared-types';
import { AccessService } from '../access/access.service';
import { AuditService } from '../audit/audit.service';
import { Pagination } from '../common/dto/pagination.dto';
import { CreatorHelper } from '../common/helpers/creator.helper';
import { enumFilter, scopeToOrganisation, searchFilter } from '../common/helpers/organisation-scope.helper';
import { assertUsersBelongToOrganisation } from '../common/helpers/user-reference.helper';
import { CreateCareHomeDto, ListCareHomesDto, UpdateCareHomeDto } from './dto/care-home.dto';
import { CARE_HOME_INCLUDE, toCareHomeView } from './helpers/care-home.mapper';

@Injectable()
export class CareHomesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly access: AccessService,
    private readonly audit: AuditService,
  ) {}

  async list(user: RequestUser, query: ListCareHomesDto): Promise<Paginated<CareHomeView>> {
    const where = {
      ...scopeToOrganisation(user.organisationId),
      ...this.access.homeFilter(user, 'careHome:view', 'id'),
      ...(query.regionId ? { regionId: query.regionId } : {}),
      ...enumFilter(query.status, HOME_OPERATING_STATUSES, 'operatingStatus'),
      ...searchFilter(query.search, ['name', 'code', 'postcode']),
    };
    const [rows, total] = await Promise.all([
      this.prisma.careHome.findMany({ where, include: CARE_HOME_INCLUDE, orderBy: { name: 'asc' }, skip: query.skip, take: query.limit }),
      this.prisma.careHome.count({ where }),
    ]);
    return Pagination.of(rows.map(toCareHomeView), total, query) as unknown as Paginated<CareHomeView>;
  }

  async get(user: RequestUser, id: string): Promise<CareHomeView> {
    this.access.assertHome(user, 'careHome:view', id);
    return toCareHomeView(await this.require(user.organisationId, id));
  }

  async create(user: RequestUser, dto: CreateCareHomeDto): Promise<CareHomeView> {
    await this.validateReferences(user.organisationId, dto);
    const code = dto.code.toUpperCase();
    if (await this.prisma.careHome.findFirst({ where: scopeToOrganisation(user.organisationId, { code }) })) {
      throw new ConflictException('A care home with this code already exists.');
    }
    const row = await this.prisma.careHome.create({
      data: { ...this.toData(dto), name: dto.name, code, organisationId: user.organisationId, createdBy: CreatorHelper.resolve(user) },
      include: CARE_HOME_INCLUDE,
    });
    await this.audit.record(user, { action: 'care-home.created', entityType: 'CareHome', entityId: row.id, careHomeId: row.id });
    return toCareHomeView(row);
  }

  async update(user: RequestUser, id: string, dto: UpdateCareHomeDto): Promise<CareHomeView> {
    this.access.assertHome(user, 'careHome:edit', id);
    await this.require(user.organisationId, id);
    await this.validateReferences(user.organisationId, dto);
    const row = await this.prisma.careHome.update({
      where: { id },
      data: { ...this.toData(dto), ...(dto.name ? { name: dto.name } : {}), updatedBy: CreatorHelper.resolve(user) },
      include: CARE_HOME_INCLUDE,
    });
    await this.audit.record(user, { action: 'care-home.updated', entityType: 'CareHome', entityId: id, careHomeId: id });
    return toCareHomeView(row);
  }

  async archive(user: RequestUser, id: string): Promise<void> {
    await this.require(user.organisationId, id);
    await this.prisma.careHome.update({
      where: { id },
      data: { operatingStatus: 'CLOSED', updatedBy: CreatorHelper.resolve(user) },
    });
    await this.audit.record(user, { action: 'care-home.closed', entityType: 'CareHome', entityId: id, careHomeId: id });
  }

  private toData(dto: UpdateCareHomeDto) {
    const { name: _name, registrationDate, openingDate, ...rest } = dto;
    return {
      ...rest,
      ...(registrationDate ? { registrationDate: new Date(registrationDate) } : {}),
      ...(openingDate ? { openingDate: new Date(openingDate) } : {}),
    };
  }

  private async validateReferences(organisationId: string, dto: UpdateCareHomeDto): Promise<void> {
    if ((dto.operationalBeds ?? 0) > (dto.registeredBeds ?? Number.MAX_SAFE_INTEGER)) {
      throw new BadRequestException('Operational beds cannot exceed registered beds.');
    }
    await assertUsersBelongToOrganisation(this.prisma, organisationId, [dto.homeManagerId, dto.deputyManagerId]);
    if (dto.regionId && !(await this.prisma.region.findFirst({ where: scopeToOrganisation(organisationId, { id: dto.regionId }) }))) {
      throw new BadRequestException('That region does not belong to this organisation.');
    }
  }

  private async require(organisationId: string, id: string) {
    const row = await this.prisma.careHome.findFirst({ where: scopeToOrganisation(organisationId, { id }), include: CARE_HOME_INCLUDE });
    if (!row) throw new NotFoundException('Care home not found.');
    return row;
  }
}
