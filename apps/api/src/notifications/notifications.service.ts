import { Injectable } from '@nestjs/common';
import { PrismaService } from '@growthplug-care/db';
import type { NotificationView, Paginated } from '@growthplug-care/shared-types';
import { Pagination, PaginationOptionsDto } from '../common/dto/pagination.dto';
import type { NotifyInput } from './interfaces/notify-input.interface';

/**
 * In-app notifications. Content is deliberately generic so a sensitive record
 * never leaks into a notification; the link leads to the permission-checked page.
 */
@Injectable()
export class NotificationsService {
  constructor(private readonly prisma: PrismaService) {}

  async notify(organisationId: string, userIds: string[], input: NotifyInput): Promise<void> {
    const recipients = [...new Set(userIds.filter(Boolean))];
    if (!recipients.length) return;
    await this.prisma.notification.createMany({
      data: recipients.map((userId) => ({
        organisationId,
        userId,
        type: input.type,
        title: input.title,
        body: input.body ?? null,
        link: input.link ?? null,
      })),
    });
  }

  async list(userId: string, query: PaginationOptionsDto & { unreadOnly?: boolean }): Promise<Paginated<NotificationView>> {
    const where = { userId, ...(query.status === 'UNREAD' ? { readAt: null } : {}) };
    const [rows, total] = await Promise.all([
      this.prisma.notification.findMany({ where, orderBy: { createdAt: 'desc' }, skip: query.skip, take: query.limit }),
      this.prisma.notification.count({ where }),
    ]);
    const data: NotificationView[] = rows.map((row) => ({
      id: row.id,
      type: row.type,
      title: row.title,
      body: row.body,
      link: row.link,
      readAt: row.readAt?.toISOString() ?? null,
      createdAt: row.createdAt.toISOString(),
    }));
    return Pagination.of(data, total, query) as unknown as Paginated<NotificationView>;
  }

  unreadCount(userId: string): Promise<number> {
    return this.prisma.notification.count({ where: { userId, readAt: null } });
  }

  async markRead(userId: string, id: string): Promise<void> {
    await this.prisma.notification.updateMany({ where: { id, userId, readAt: null }, data: { readAt: new Date() } });
  }

  async markAllRead(userId: string): Promise<void> {
    await this.prisma.notification.updateMany({ where: { userId, readAt: null }, data: { readAt: new Date() } });
  }
}
