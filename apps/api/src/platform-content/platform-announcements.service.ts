import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '@growthplug-care/db';
import type { AnnouncementCategory, AnnouncementView, RequestUser, WhatsNewView } from '@growthplug-care/shared-types';
import { AuditService } from '../audit/audit.service';
import type { SaveAnnouncementDto } from './dto/platform-content.dto';
import { WHATS_NEW_LIMIT } from './constants/platform-content.constants';

type AnnouncementRow = { id: string; title: string; body: string; category: string; publishedAt: Date | null };

/** The platform's "What's new" entries: written by a platform administrator, read by everyone. */
@Injectable()
export class PlatformAnnouncementsService {
  constructor(private readonly prisma: PrismaService, private readonly auditLog: AuditService) {}

  /** What a signed-in organisation user sees: published entries, newest first, with those since they last looked marked as new. */
  async whatsNew(user: RequestUser): Promise<WhatsNewView> {
    const [person, rows] = await Promise.all([
      this.prisma.user.findUnique({ where: { id: user.id }, select: { whatsNewSeenAt: true, createdAt: true } }),
      this.prisma.platformAnnouncement.findMany({ where: { deletedAt: null, publishedAt: { not: null, lte: new Date() } }, orderBy: { publishedAt: 'desc' }, take: WHATS_NEW_LIMIT }),
    ]);
    // A person who has never opened it is not told about entries older than their own account.
    const since = person?.whatsNewSeenAt ?? person?.createdAt ?? new Date(0);
    const entries = rows.map((row) => this.view(row, !!row.publishedAt && row.publishedAt > since));
    return { entries, unreadCount: entries.filter((entry) => entry.isUnread).length };
  }

  async markSeen(user: RequestUser): Promise<void> {
    await this.prisma.user.update({ where: { id: user.id }, data: { whatsNewSeenAt: new Date() } });
  }

  async listAll(): Promise<AnnouncementView[]> {
    const rows = await this.prisma.platformAnnouncement.findMany({ where: { deletedAt: null }, orderBy: [{ publishedAt: { sort: 'desc', nulls: 'first' } }, { createdAt: 'desc' }], take: 500 });
    return rows.map((row) => this.view(row, false));
  }

  async create(actor: RequestUser, dto: SaveAnnouncementDto): Promise<AnnouncementView> {
    const row = await this.prisma.platformAnnouncement.create({ data: { title: dto.title, body: dto.body, category: dto.category, publishedAt: dto.isPublished ? new Date() : null, createdById: actor.id, createdByName: actor.name } });
    await this.auditLog.record(actor, { action: 'announcement.created', entityType: 'PlatformAnnouncement', entityId: row.id, organisationId: null, metadata: { published: dto.isPublished } });
    return this.view(row, false);
  }

  /** Publishing a draft stamps the time it went live; saving a published entry keeps that time, and unpublishing returns it to a draft. */
  async update(actor: RequestUser, id: string, dto: SaveAnnouncementDto): Promise<AnnouncementView> {
    const existing = await this.require(id);
    const publishedAt = dto.isPublished ? existing.publishedAt ?? new Date() : null;
    const row = await this.prisma.platformAnnouncement.update({ where: { id }, data: { title: dto.title, body: dto.body, category: dto.category, publishedAt } });
    await this.auditLog.record(actor, { action: 'announcement.updated', entityType: 'PlatformAnnouncement', entityId: id, organisationId: null, metadata: { published: dto.isPublished } });
    return this.view(row, false);
  }

  async remove(actor: RequestUser, id: string): Promise<void> {
    await this.require(id);
    await this.prisma.platformAnnouncement.update({ where: { id }, data: { deletedAt: new Date() } });
    await this.auditLog.record(actor, { action: 'announcement.removed', entityType: 'PlatformAnnouncement', entityId: id, organisationId: null });
  }

  private async require(id: string) {
    const row = await this.prisma.platformAnnouncement.findFirst({ where: { id, deletedAt: null } });
    if (!row) throw new NotFoundException('That announcement was not found.');
    return row;
  }

  private view(row: AnnouncementRow, isUnread: boolean): AnnouncementView {
    return { id: row.id, title: row.title, body: row.body, category: row.category as AnnouncementCategory, publishedAt: row.publishedAt?.toISOString() ?? null, isUnread };
  }
}
