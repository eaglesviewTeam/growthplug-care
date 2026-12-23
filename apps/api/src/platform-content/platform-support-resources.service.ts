import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '@growthplug-care/db';
import { SUPPORT_RESOURCE_LIMITS, type RequestUser, type SupportResourceKind, type SupportResourceView } from '@growthplug-care/shared-types';
import { AuditService } from '../audit/audit.service';
import type { SaveSupportResourceDto } from './dto/platform-content.dto';

type ResourceRow = { id: string; title: string; description: string | null; url: string; kind: string; sortOrder: number; isPublished: boolean };

/** Links and documents every organisation can open from the Support page, such as the CQC's guide to the regulations. */
@Injectable()
export class PlatformSupportResourcesService {
  constructor(private readonly prisma: PrismaService, private readonly auditLog: AuditService) {}

  /** What an organisation user sees: published items only, in the order the platform set. */
  async published(): Promise<SupportResourceView[]> {
    const rows = await this.prisma.platformSupportResource.findMany({ where: { deletedAt: null, isPublished: true }, orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }] });
    return rows.map((row) => this.view(row));
  }

  async listAll(): Promise<SupportResourceView[]> {
    const rows = await this.prisma.platformSupportResource.findMany({ where: { deletedAt: null }, orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }] });
    return rows.map((row) => this.view(row));
  }

  async create(actor: RequestUser, dto: SaveSupportResourceDto): Promise<SupportResourceView> {
    if ((await this.prisma.platformSupportResource.count({ where: { deletedAt: null } })) >= SUPPORT_RESOURCE_LIMITS.count) throw new BadRequestException('There are too many support items. Remove one first.');
    const row = await this.prisma.platformSupportResource.create({ data: this.data(dto) });
    await this.auditLog.record(actor, { action: 'support-resource.created', entityType: 'PlatformSupportResource', entityId: row.id, organisationId: null });
    return this.view(row);
  }

  async update(actor: RequestUser, id: string, dto: SaveSupportResourceDto): Promise<SupportResourceView> {
    await this.require(id);
    const row = await this.prisma.platformSupportResource.update({ where: { id }, data: this.data(dto) });
    await this.auditLog.record(actor, { action: 'support-resource.updated', entityType: 'PlatformSupportResource', entityId: id, organisationId: null });
    return this.view(row);
  }

  async remove(actor: RequestUser, id: string): Promise<void> {
    await this.require(id);
    await this.prisma.platformSupportResource.update({ where: { id }, data: { deletedAt: new Date() } });
    await this.auditLog.record(actor, { action: 'support-resource.removed', entityType: 'PlatformSupportResource', entityId: id, organisationId: null });
  }

  private data(dto: SaveSupportResourceDto) {
    return { title: dto.title, description: dto.description?.trim() || null, url: dto.url, kind: dto.kind, sortOrder: dto.sortOrder, isPublished: dto.isPublished };
  }

  private async require(id: string) {
    const row = await this.prisma.platformSupportResource.findFirst({ where: { id, deletedAt: null } });
    if (!row) throw new NotFoundException('That support item was not found.');
    return row;
  }

  private view(row: ResourceRow): SupportResourceView {
    return { id: row.id, title: row.title, description: row.description, url: row.url, kind: row.kind as SupportResourceKind, sortOrder: row.sortOrder, isPublished: row.isPublished };
  }
}
