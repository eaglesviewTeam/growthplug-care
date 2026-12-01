import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PrismaService } from '@growthplug-care/db';
import type { NotificationCategory, NotificationView, Paginated } from '@growthplug-care/shared-types';
import { Pagination } from '../common/dto/pagination.dto';
import { MailService } from '../mail/mail.service';
import { EMAIL_BODY_TEXT, EMAIL_LINK_LABEL } from './constants/notification-email.constants';
import type { ListNotificationsDto } from './dto/list-notifications.dto';
import { categoryForType, resolveChannels, typesInCategory } from './helpers/notification-category.helper';
import type { NotifyInput } from './interfaces/notify-input.interface';
import { NotificationHomeService } from './notification-home.service';
import { NotificationPreferencesService } from './notification-preferences.service';

/**
 * In-app notifications, plus an email when the person's settings ask for one. Content is deliberately
 * generic so a sensitive record never leaks into a notification; the link leads to the permission-checked page.
 */
@Injectable()
export class NotificationsService {
  private readonly logger = new Logger(NotificationsService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly preferences: NotificationPreferencesService,
    private readonly homes: NotificationHomeService,
    private readonly mail: MailService,
    private readonly config: ConfigService,
  ) {}

  async notify(organisationId: string, userIds: string[], input: NotifyInput): Promise<void> {
    const recipients = [...new Set(userIds.filter(Boolean))];
    if (!recipients.length) return;
    const category = categoryForType(input.type);
    const stored = await this.preferences.forUsers(recipients);
    const channels = new Map(recipients.map((userId) => [userId, resolveChannels(category, stored.get(userId)?.get(category))]));

    const inAppRecipients = recipients.filter((userId) => channels.get(userId)?.inApp);
    if (inAppRecipients.length) {
      const careHomeId = input.careHomeId ?? (await this.homes.fromLink(input.link));
      await this.prisma.notification.createMany({
        data: inAppRecipients.map((userId) => ({
          organisationId,
          userId,
          type: input.type,
          title: input.title,
          body: input.body ?? null,
          link: input.link ?? null,
          careHomeId,
        })),
      });
    }
    const emailRecipients = recipients.filter((userId) => channels.get(userId)?.email);
    if (emailRecipients.length) await this.sendEmails(emailRecipients, input, category);
  }

  async list(userId: string, query: ListNotificationsDto): Promise<Paginated<NotificationView>> {
    const where = { userId, ...this.homeFilter(query.careHomeId), ...(query.status === 'UNREAD' ? { readAt: null } : {}), ...(await this.categoryFilter(userId, query.category)) };
    const [rows, total] = await Promise.all([
      this.prisma.notification.findMany({ where, orderBy: { createdAt: 'desc' }, skip: query.skip, take: query.limit }),
      this.prisma.notification.count({ where }),
    ]);
    const data: NotificationView[] = rows.map((row) => ({
      id: row.id,
      type: row.type,
      category: categoryForType(row.type),
      title: row.title,
      body: row.body,
      link: row.link,
      readAt: row.readAt?.toISOString() ?? null,
      createdAt: row.createdAt.toISOString(),
    }));
    return Pagination.of(data, total, query) as unknown as Paginated<NotificationView>;
  }

  unreadCount(userId: string, careHomeId?: string): Promise<number> {
    return this.prisma.notification.count({ where: { userId, readAt: null, ...this.homeFilter(careHomeId) } });
  }

  async markRead(userId: string, id: string): Promise<void> {
    await this.prisma.notification.updateMany({ where: { id, userId, readAt: null }, data: { readAt: new Date() } });
  }

  async markAllRead(userId: string, careHomeId?: string): Promise<void> {
    await this.prisma.notification.updateMany({ where: { userId, readAt: null, ...this.homeFilter(careHomeId) }, data: { readAt: new Date() } });
  }

  /** With a care home chosen: that home's notifications plus those that are about everyone. With none: all of them. */
  private homeFilter(careHomeId: string | undefined) {
    return careHomeId ? { OR: [{ careHomeId }, { careHomeId: null }] } : {};
  }

  /** The categories are worked out from the type, so a category filter becomes a list of that person's matching types. */
  private async categoryFilter(userId: string, category: string | undefined) {
    if (!category) return {};
    const kinds = await this.prisma.notification.findMany({ where: { userId }, distinct: ['type'], select: { type: true } });
    return { type: { in: typesInCategory(kinds.map((kind) => kind.type), category as NotificationCategory) } };
  }

  /** The email says only that something needs attention and where to look; the body is never copied in. */
  private async sendEmails(userIds: string[], input: NotifyInput, category: NotificationCategory): Promise<void> {
    try {
      const users = await this.prisma.user.findMany({ where: { id: { in: userIds }, accountStatus: 'ACTIVE' }, select: { email: true } });
      const baseUrl = this.config.get<string>('TENANT_URL') ?? 'http://localhost:3100';
      const actionUrl = `${baseUrl}${input.link ?? '/notifications/'}`;
      await Promise.allSettled(
        users.map((user) =>
          this.mail.send({ to: user.email, subject: input.title, heading: input.title, paragraphs: [EMAIL_BODY_TEXT[category] ?? EMAIL_BODY_TEXT.system], actionLabel: EMAIL_LINK_LABEL, actionUrl }),
        ),
      );
    } catch (error) {
      this.logger.error(`Notification email failed: ${error instanceof Error ? error.message : error}`);
    }
  }
}
