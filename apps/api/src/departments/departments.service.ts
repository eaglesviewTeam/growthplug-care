import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '@growthplug-care/db';
import type { DepartmentView, Paginated, RequestUser } from '@growthplug-care/shared-types';
import { AccessService } from '../access/access.service';
import { AuditService } from '../audit/audit.service';
import { Pagination } from '../common/dto/pagination.dto';
import { CreatorHelper } from '../common/helpers/creator.helper';
import { scopeToOrganisation, searchFilter } from '../common/helpers/organisation-scope.helper';
import { PERSON_SELECT, toPersonSummary } from '../common/helpers/person-summary.helper';
import { assertUsersBelongToOrganisation } from '../common/helpers/user-reference.helper';
import { CreateDepartmentDto, ListDepartmentsDto, UpdateDepartmentDto } from './dto/department.dto';

const INCLUDE = { manager: { select: PERSON_SELECT }, careHome: { select: { id: true, name: true } } } as const;

@Injectable()
export class DepartmentsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly access: AccessService,
    private readonly audit: AuditService,
  ) {}

  /** Organisation-wide departments are visible to everyone; home departments only within the user's homes. */
  async list(user: RequestUser, query: ListDepartmentsDto): Promise<Paginated<DepartmentView>> {
    const scope = this.access.scope(user, 'department:view');
    const where = {
      ...scopeToOrganisation(user.organisationId),
      ...(scope.all ? {} : { OR: [{ careHomeId: null }, { careHomeId: { in: scope.homeIds } }] }),
      ...(query.careHomeId ? { careHomeId: query.careHomeId } : {}),
      ...(query.status === 'ACTIVE' ? { isActive: true } : query.status === 'INACTIVE' ? { isActive: false } : {}),
      ...searchFilter(query.search, ['name', 'code']),
    };
    const [rows, total] = await Promise.all([
      this.prisma.department.findMany({ where, include: INCLUDE, orderBy: { name: 'asc' }, skip: query.skip, take: query.limit }),
      this.prisma.department.count({ where }),
    ]);
    return Pagination.of(rows.map(toView), total, query) as unknown as Paginated<DepartmentView>;
  }

  async create(user: RequestUser, dto: CreateDepartmentDto): Promise<DepartmentView> {
    this.access.assertHome(user, 'department:create', dto.careHomeId);
    await this.validate(user.organisationId, dto.careHomeId, dto.managerId);
    const code = dto.code.toUpperCase();
    if (await this.prisma.department.findFirst({ where: scopeToOrganisation(user.organisationId, { code, careHomeId: dto.careHomeId ?? null }) })) {
      throw new ConflictException('A department with this code already exists here.');
    }
    const row = await this.prisma.department.create({
      data: { ...dto, code, organisationId: user.organisationId, createdBy: CreatorHelper.resolve(user) },
      include: INCLUDE,
    });
    await this.audit.record(user, { action: 'department.created', entityType: 'Department', entityId: row.id, careHomeId: row.careHomeId });
    return toView(row);
  }

  async update(user: RequestUser, id: string, dto: UpdateDepartmentDto): Promise<DepartmentView> {
    const existing = await this.require(user.organisationId, id);
    this.access.assertHome(user, 'department:edit', existing.careHomeId);
    if (dto.managerId) await assertUsersBelongToOrganisation(this.prisma, user.organisationId, [dto.managerId]);
    const row = await this.prisma.department.update({ where: { id }, data: { ...dto, updatedBy: CreatorHelper.resolve(user) }, include: INCLUDE });
    await this.audit.record(user, { action: 'department.updated', entityType: 'Department', entityId: id, careHomeId: row.careHomeId });
    return toView(row);
  }

  async archive(user: RequestUser, id: string): Promise<void> {
    const existing = await this.require(user.organisationId, id);
    this.access.assertHome(user, 'department:archive', existing.careHomeId);
    await this.prisma.department.update({ where: { id }, data: { isActive: false, updatedBy: CreatorHelper.resolve(user) } });
    await this.audit.record(user, { action: 'department.archived', entityType: 'Department', entityId: id, careHomeId: existing.careHomeId });
  }

  private async validate(organisationId: string, careHomeId?: string, managerId?: string) {
    await assertUsersBelongToOrganisation(this.prisma, organisationId, [managerId]);
    if (careHomeId && !(await this.prisma.careHome.findFirst({ where: scopeToOrganisation(organisationId, { id: careHomeId }) }))) {
      throw new BadRequestException('That care home does not belong to this organisation.');
    }
  }

  private async require(organisationId: string, id: string) {
    const row = await this.prisma.department.findFirst({ where: scopeToOrganisation(organisationId, { id }) });
    if (!row) throw new NotFoundException('Department not found.');
    return row;
  }
}

function toView(row: any): DepartmentView {
  return {
    id: row.id,
    organisationId: row.organisationId,
    careHomeId: row.careHomeId,
    careHome: row.careHome ?? null,
    name: row.name,
    code: row.code,
    description: row.description,
    managerId: row.managerId,
    manager: toPersonSummary(row.manager),
    isActive: row.isActive,
  };
}
