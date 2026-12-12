import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '@growthplug-care/db';
import type { ReadingCategoryView, RequestUser } from '@growthplug-care/shared-types';
import { AccessService } from '../access/access.service';
import { AuditService } from '../audit/audit.service';
import { scopeToOrganisation } from '../common/helpers/organisation-scope.helper';
import { CreateReadingCategoryDto, UpdateReadingCategoryDto } from './dto/reading-category.dto';

const ENTITY = 'CareReadingCategory';

/** The kinds of reading a home records beyond the built-in ones. They are switched off, never deleted, so old readings keep their name. */
@Injectable()
export class CareReadingCategoriesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly access: AccessService,
    private readonly auditLog: AuditService,
  ) {}

  async list(user: RequestUser, careHomeId?: string): Promise<ReadingCategoryView[]> {
    const rows = await this.prisma.careReadingCategory.findMany({
      where: { ...scopeToOrganisation(user.organisationId as string, {}), deletedAt: null, ...(careHomeId ? { OR: [{ careHomeId: null }, { careHomeId }] } : {}) },
      orderBy: { name: 'asc' },
    });
    const homes = await this.prisma.careHome.findMany({ where: { organisationId: user.organisationId as string }, select: { id: true, name: true } });
    const names = new Map(homes.map((home) => [home.id, home.name]));
    return rows.map((row) => ({ id: row.id, careHomeId: row.careHomeId, careHomeName: row.careHomeId ? names.get(row.careHomeId) ?? null : null, name: row.name, unit: row.unit, isNumeric: row.isNumeric, normalMin: row.normalMin, normalMax: row.normalMax, isActive: row.isActive }));
  }

  async create(user: RequestUser, dto: CreateReadingCategoryDto): Promise<ReadingCategoryView[]> {
    this.access.assertHome(user, 'clinical:configure', dto.careHomeId);
    const isNumeric = dto.isNumeric ?? true;
    this.checkRange(isNumeric, dto.normalMin, dto.normalMax);
    await this.assertNameFree(user, dto.name, dto.careHomeId ?? null);
    const row = await this.prisma.careReadingCategory.create({ data: { organisationId: user.organisationId as string, careHomeId: dto.careHomeId ?? null, name: dto.name.trim(), unit: isNumeric ? dto.unit?.trim() || null : null, isNumeric, normalMin: isNumeric ? dto.normalMin ?? null : null, normalMax: isNumeric ? dto.normalMax ?? null : null } });
    await this.auditLog.record(user, { action: 'care.reading_category.created', entityType: ENTITY, entityId: row.id, careHomeId: row.careHomeId ?? undefined, metadata: { name: row.name } });
    return this.list(user);
  }

  async update(user: RequestUser, id: string, dto: UpdateReadingCategoryDto): Promise<ReadingCategoryView[]> {
    const row = await this.prisma.careReadingCategory.findFirst({ where: { ...scopeToOrganisation(user.organisationId as string, { id }), deletedAt: null } });
    if (!row) throw new NotFoundException('That kind of reading was not found.');
    this.access.assertHome(user, 'clinical:configure', row.careHomeId ?? undefined);
    const min = dto.normalMin === undefined ? row.normalMin : dto.normalMin;
    const max = dto.normalMax === undefined ? row.normalMax : dto.normalMax;
    this.checkRange(row.isNumeric, min ?? undefined, max ?? undefined);
    if (dto.name && dto.name.trim().toLowerCase() !== row.name.toLowerCase()) await this.assertNameFree(user, dto.name, row.careHomeId);
    await this.prisma.careReadingCategory.update({ where: { id }, data: { ...(dto.name ? { name: dto.name.trim() } : {}), ...(dto.unit !== undefined && row.isNumeric ? { unit: dto.unit.trim() || null } : {}), normalMin: min, normalMax: max, ...(dto.isActive !== undefined ? { isActive: dto.isActive } : {}) } });
    await this.auditLog.record(user, { action: 'care.reading_category.updated', entityType: ENTITY, entityId: id, careHomeId: row.careHomeId ?? undefined, metadata: { name: dto.name ?? row.name } });
    return this.list(user);
  }

  async remove(user: RequestUser, id: string): Promise<void> {
    const row = await this.prisma.careReadingCategory.findFirst({ where: { ...scopeToOrganisation(user.organisationId as string, { id }), deletedAt: null } });
    if (!row) throw new NotFoundException('That kind of reading was not found.');
    this.access.assertHome(user, 'clinical:configure', row.careHomeId ?? undefined);
    await this.prisma.careReadingCategory.update({ where: { id }, data: { deletedAt: new Date(), isActive: false } });
    await this.auditLog.record(user, { action: 'care.reading_category.removed', entityType: ENTITY, entityId: id, careHomeId: row.careHomeId ?? undefined, metadata: { name: row.name } });
  }

  private checkRange(isNumeric: boolean, min?: number, max?: number) {
    if (isNumeric && min !== undefined && max !== undefined && max < min) throw new BadRequestException('The highest usual value cannot be below the lowest.');
  }

  private async assertNameFree(user: RequestUser, name: string, careHomeId: string | null) {
    const clash = await this.prisma.careReadingCategory.count({ where: { organisationId: user.organisationId as string, careHomeId, deletedAt: null, name: { equals: name.trim(), mode: 'insensitive' } } });
    if (clash) throw new BadRequestException('There is already a kind of reading with that name.');
  }
}
