import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '@growthplug-care/db';
import { DEFAULT_INCIDENT_CATEGORIES, type IncidentCategoryView, type RequestUser } from '@growthplug-care/shared-types';
import { AuditService } from '../audit/audit.service';
import { CreatorHelper } from '../common/helpers/creator.helper';
import { scopeToOrganisation } from '../common/helpers/organisation-scope.helper';
import { CreateIncidentCategoryDto, UpdateIncidentCategoryDto } from './dto/incident-settings.dto';

/** The categories an organisation sorts incidents into. A starter set is created the first time they are read. */
@Injectable()
export class IncidentCategoriesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly auditLog: AuditService,
  ) {}

  async list(organisationId: string, includeInactive: boolean): Promise<IncidentCategoryView[]> {
    await this.ensureDefaults(organisationId);
    const rows = await this.prisma.incidentCategory.findMany({
      where: scopeToOrganisation(organisationId, includeInactive ? {} : { isActive: true }),
      orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }],
    });
    return rows.map((row) => this.toView(row));
  }

  /** Safe to call often and from several requests at once: the unique name stops duplicates. */
  async ensureDefaults(organisationId: string): Promise<void> {
    if (await this.prisma.incidentCategory.count({ where: scopeToOrganisation(organisationId) })) return;
    await this.prisma.incidentCategory.createMany({
      data: DEFAULT_INCIDENT_CATEGORIES.map((name, index) => ({ organisationId, name, sortOrder: index, createdBy: CreatorHelper.system() })),
      skipDuplicates: true,
    });
  }

  async create(user: RequestUser, dto: CreateIncidentCategoryDto): Promise<IncidentCategoryView> {
    await this.ensureDefaults(user.organisationId);
    await this.assertNameFree(user.organisationId, dto.name);
    const last = await this.prisma.incidentCategory.aggregate({ where: scopeToOrganisation(user.organisationId), _max: { sortOrder: true } });
    const row = await this.prisma.incidentCategory.create({
      data: { organisationId: user.organisationId, name: dto.name.trim(), description: dto.description?.trim(), sortOrder: (last._max.sortOrder ?? 0) + 1, createdBy: CreatorHelper.resolve(user) },
    });
    await this.auditLog.record(user, { action: 'incident.category.created', entityType: 'IncidentCategory', entityId: row.id });
    return this.toView(row);
  }

  async update(user: RequestUser, id: string, dto: UpdateIncidentCategoryDto): Promise<IncidentCategoryView> {
    const existing = await this.require(user.organisationId, id);
    if (dto.name && dto.name.trim().toLowerCase() !== existing.name.toLowerCase()) await this.assertNameFree(user.organisationId, dto.name, id);
    const row = await this.prisma.incidentCategory.update({
      where: { id },
      data: { name: dto.name?.trim(), description: dto.description?.trim(), isActive: dto.isActive, sortOrder: dto.sortOrder, updatedBy: CreatorHelper.resolve(user) },
    });
    await this.auditLog.record(user, { action: 'incident.category.updated', entityType: 'IncidentCategory', entityId: id });
    return this.toView(row);
  }

  /** A category that incidents already use is switched off instead, so their history keeps its label. */
  async remove(user: RequestUser, id: string): Promise<void> {
    await this.require(user.organisationId, id);
    if (await this.prisma.incident.count({ where: { organisationId: user.organisationId, categoryId: id } })) {
      throw new ConflictException('Incidents already use this category. Switch it off instead.');
    }
    await this.prisma.incidentCategory.delete({ where: { id }, data: { deletedBy: CreatorHelper.resolve(user) } } as never);
    await this.auditLog.record(user, { action: 'incident.category.deleted', entityType: 'IncidentCategory', entityId: id });
  }

  /** The category for a new report: it must belong to the organisation and be switched on. */
  async requireActive(organisationId: string, id: string) {
    const row = await this.prisma.incidentCategory.findFirst({ where: scopeToOrganisation(organisationId, { id, isActive: true }) });
    return row;
  }

  private async require(organisationId: string, id: string) {
    const row = await this.prisma.incidentCategory.findFirst({ where: scopeToOrganisation(organisationId, { id }) });
    if (!row) throw new NotFoundException('Category not found.');
    return row;
  }

  private async assertNameFree(organisationId: string, name: string, exceptId?: string) {
    const clash = await this.prisma.incidentCategory.findFirst({ where: scopeToOrganisation(organisationId, { name: { equals: name.trim(), mode: 'insensitive' }, ...(exceptId ? { id: { not: exceptId } } : {}) }) });
    if (clash) throw new ConflictException('There is already a category with that name.');
  }

  private toView(row: { id: string; name: string; description: string | null; sortOrder: number; isActive: boolean }): IncidentCategoryView {
    return { id: row.id, name: row.name, description: row.description, sortOrder: row.sortOrder, isActive: row.isActive };
  }
}
