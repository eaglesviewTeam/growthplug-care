import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '@growthplug-care/db';
import { DEFAULT_DOCUMENT_CATEGORIES, type DocumentCategoryView, type RequestUser } from '@growthplug-care/shared-types';
import { AuditService } from '../audit/audit.service';
import { CreatorHelper } from '../common/helpers/creator.helper';
import { scopeToOrganisation } from '../common/helpers/organisation-scope.helper';
import { SaveCategoryDto } from './dto/document.dto';

/** The categories an organisation files its documents under. Defaults appear on first use. */
@Injectable()
export class DocumentCategoriesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly auditLog: AuditService,
  ) {}

  async ensureDefaults(organisationId: string): Promise<void> {
    if (await this.prisma.documentCategory.count({ where: { organisationId } })) return;
    await this.prisma.documentCategory.createMany({
      data: DEFAULT_DOCUMENT_CATEGORIES.map((name, index) => ({ organisationId, name, sortOrder: index })),
      skipDuplicates: true,
    });
  }

  async list(user: RequestUser): Promise<DocumentCategoryView[]> {
    await this.ensureDefaults(user.organisationId);
    const rows = await this.prisma.documentCategory.findMany({
      where: scopeToOrganisation(user.organisationId),
      orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }],
      include: { _count: { select: { documents: true } } },
    });
    return rows.map((row) => ({ id: row.id, name: row.name, description: row.description, sortOrder: row.sortOrder, isActive: row.isActive, documentCount: row._count.documents }));
  }

  async create(user: RequestUser, dto: SaveCategoryDto): Promise<DocumentCategoryView> {
    await this.assertNameFree(user.organisationId, dto.name);
    const row = await this.prisma.documentCategory.create({
      data: { organisationId: user.organisationId, name: dto.name.trim(), description: dto.description?.trim(), sortOrder: dto.sortOrder ?? 100, isActive: dto.isActive ?? true, createdBy: CreatorHelper.resolve(user) },
    });
    await this.auditLog.record(user, { action: 'document.category_created', entityType: 'DocumentCategory', entityId: row.id });
    return { id: row.id, name: row.name, description: row.description, sortOrder: row.sortOrder, isActive: row.isActive, documentCount: 0 };
  }

  async update(user: RequestUser, id: string, dto: Partial<SaveCategoryDto>): Promise<DocumentCategoryView> {
    const existing = await this.require(user.organisationId, id);
    if (dto.name && dto.name.trim().toLowerCase() !== existing.name.toLowerCase()) await this.assertNameFree(user.organisationId, dto.name);
    const row = await this.prisma.documentCategory.update({
      where: { id },
      data: { name: dto.name?.trim(), description: dto.description?.trim(), sortOrder: dto.sortOrder, isActive: dto.isActive, updatedBy: CreatorHelper.resolve(user) },
      include: { _count: { select: { documents: true } } },
    });
    await this.auditLog.record(user, { action: 'document.category_updated', entityType: 'DocumentCategory', entityId: id });
    return { id: row.id, name: row.name, description: row.description, sortOrder: row.sortOrder, isActive: row.isActive, documentCount: row._count.documents };
  }

  async remove(user: RequestUser, id: string): Promise<void> {
    await this.require(user.organisationId, id);
    if (await this.prisma.document.count({ where: { organisationId: user.organisationId, categoryId: id } })) {
      throw new ConflictException('Documents are filed under this category. Switch it off instead of deleting it.');
    }
    await this.prisma.documentCategory.delete({ where: { id }, data: { deletedBy: CreatorHelper.resolve(user) } } as never);
    await this.auditLog.record(user, { action: 'document.category_removed', entityType: 'DocumentCategory', entityId: id });
  }

  /** A category the organisation owns and that is switched on. */
  async requireActive(organisationId: string, id: string) {
    const row = await this.require(organisationId, id);
    if (!row.isActive) throw new ConflictException('That category is switched off.');
    return row;
  }

  private async require(organisationId: string, id: string) {
    const row = await this.prisma.documentCategory.findFirst({ where: scopeToOrganisation(organisationId, { id }) });
    if (!row) throw new NotFoundException('Category not found.');
    return row;
  }

  private async assertNameFree(organisationId: string, name: string): Promise<void> {
    const clash = await this.prisma.documentCategory.findFirst({ where: scopeToOrganisation(organisationId, { name: { equals: name.trim(), mode: 'insensitive' } }) });
    if (clash) throw new ConflictException('A category with that name already exists.');
  }
}
