import { BadRequestException, ConflictException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '@growthplug-care/db';
import { RISK_CATEGORIES, type RequestUser, type RiskCategoryView } from '@growthplug-care/shared-types';
import { AccessService } from '../access/access.service';
import { AuditService } from '../audit/audit.service';
import { CreatorHelper } from '../common/helpers/creator.helper';
import { scopeToOrganisation } from '../common/helpers/organisation-scope.helper';
import type { CreateRiskCategoryDto } from './dto/risk-category.dto';

/**
 * The categories a risk can be filed under. An organisation starts with the built-in list; it can then add its own
 * and remove any it does not use. A category added for one care home is offered only there. Existing risks keep the
 * category they were filed under even if it is later removed.
 */
@Injectable()
export class RiskCategoriesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly access: AccessService,
    private readonly audit: AuditService,
  ) {}

  /** What a care home can pick: the organisation-wide categories plus the home's own. */
  async list(user: RequestUser, careHomeId?: string): Promise<RiskCategoryView[]> {
    await this.seedDefaults(user.organisationId);
    const rows = await this.prisma.riskCategory.findMany({
      where: { organisationId: user.organisationId, ...(careHomeId ? { OR: [{ careHomeId: null }, { careHomeId }] } : {}) },
      orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }],
    });
    return rows.map((row) => ({ id: row.id, name: row.name, careHomeId: row.careHomeId }));
  }

  async add(user: RequestUser, dto: CreateRiskCategoryDto): Promise<RiskCategoryView> {
    this.assertCanConfigure(user, dto.careHomeId);
    await this.seedDefaults(user.organisationId);
    const name = dto.name.trim();
    const existing = await this.prisma.riskCategory.findFirst({ where: { organisationId: user.organisationId, name: { equals: name, mode: 'insensitive' }, OR: [{ careHomeId: null }, { careHomeId: dto.careHomeId ?? null }] } });
    if (existing) throw new ConflictException('That category already exists.');
    if (dto.careHomeId && !(await this.prisma.careHome.count({ where: scopeToOrganisation(user.organisationId, { id: dto.careHomeId }) }))) throw new BadRequestException('That care home does not exist.');
    const last = await this.prisma.riskCategory.findFirst({ where: { organisationId: user.organisationId }, orderBy: { sortOrder: 'desc' }, select: { sortOrder: true } });
    const row = await this.prisma.riskCategory.create({ data: { organisationId: user.organisationId, careHomeId: dto.careHomeId ?? null, name, sortOrder: (last?.sortOrder ?? 0) + 1, createdBy: CreatorHelper.resolve(user) } });
    await this.audit.record(user, { action: 'risk.category.added', entityType: 'RiskCategory', entityId: row.id, careHomeId: row.careHomeId, metadata: { name } });
    return { id: row.id, name: row.name, careHomeId: row.careHomeId };
  }

  async remove(user: RequestUser, id: string): Promise<void> {
    const row = await this.prisma.riskCategory.findFirst({ where: scopeToOrganisation(user.organisationId, { id }) });
    if (!row) throw new NotFoundException('Category not found.');
    this.assertCanConfigure(user, row.careHomeId ?? undefined);
    await this.prisma.riskCategory.delete({ where: { id }, data: { deletedBy: CreatorHelper.resolve(user) } } as never);
    await this.audit.record(user, { action: 'risk.category.removed', entityType: 'RiskCategory', entityId: id, careHomeId: row.careHomeId, metadata: { name: row.name } });
  }

  /** A risk may only be filed under a category its home can use. A risk that keeps its old category is left alone. */
  async assertAvailable(user: RequestUser, careHomeId: string, name: string): Promise<void> {
    const available = await this.list(user, careHomeId);
    if (!available.some((category) => category.name.toLowerCase() === name.trim().toLowerCase())) throw new BadRequestException(`"${name}" is not a risk category for this care home.`);
  }

  /** Organisation-wide categories need the right across the organisation; a home's own need it at that home. */
  private assertCanConfigure(user: RequestUser, careHomeId?: string | null) {
    if (careHomeId) return this.access.assertHome(user, 'risk:configure', careHomeId);
    if (!user.access.organisation.includes('risk:configure')) throw new ForbiddenException('Only someone who manages risk settings across the organisation can change the shared categories. You can add a category for one care home instead.');
  }

  private async seedDefaults(organisationId: string): Promise<void> {
    if (await this.prisma.riskCategory.count({ where: { organisationId } })) return;
    // A removed category is soft-deleted, so the count above also guards against bringing the defaults back.
    await this.prisma.riskCategory.createMany({ data: RISK_CATEGORIES.map((name, index) => ({ organisationId, name, sortOrder: index })) });
  }
}
