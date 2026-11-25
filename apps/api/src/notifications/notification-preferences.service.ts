import { Injectable } from '@nestjs/common';
import { PrismaService } from '@growthplug-care/db';
import { NOTIFICATION_CATEGORIES, NOTIFICATION_CATEGORY_INFO, type NotificationCategory, type NotificationPreferenceView } from '@growthplug-care/shared-types';
import type { SavePreferencesDto } from './dto/notification-preference.dto';
import { resolveChannels, type StoredPreference } from './helpers/notification-category.helper';

/** Each person's choice of how to receive each kind of notification. */
@Injectable()
export class NotificationPreferencesService {
  constructor(private readonly prisma: PrismaService) {}

  async list(userId: string): Promise<NotificationPreferenceView[]> {
    const rows = await this.prisma.notificationPreference.findMany({ where: { userId } });
    const stored = new Map(rows.map((row) => [row.category, row]));
    return NOTIFICATION_CATEGORIES.map((category) => this.view(category, stored.get(category)));
  }

  async save(userId: string, dto: SavePreferencesDto): Promise<NotificationPreferenceView[]> {
    for (const item of dto.preferences) {
      const category = item.category as NotificationCategory;
      // A locked category stays on in the app whatever was sent.
      const inApp = NOTIFICATION_CATEGORY_INFO[category].locked ? true : item.inApp;
      await this.prisma.notificationPreference.upsert({
        where: { userId_category: { userId, category } },
        create: { userId, category, inApp, email: item.email },
        update: { inApp, email: item.email },
      });
    }
    return this.list(userId);
  }

  /** Stored choices for several people at once, keyed by user id then category. */
  async forUsers(userIds: string[]): Promise<Map<string, Map<string, StoredPreference>>> {
    const rows = await this.prisma.notificationPreference.findMany({ where: { userId: { in: userIds } } });
    const result = new Map<string, Map<string, StoredPreference>>();
    for (const row of rows) {
      const byCategory = result.get(row.userId) ?? new Map<string, StoredPreference>();
      byCategory.set(row.category, { inApp: row.inApp, email: row.email });
      result.set(row.userId, byCategory);
    }
    return result;
  }

  private view(category: NotificationCategory, stored?: StoredPreference): NotificationPreferenceView {
    const info = NOTIFICATION_CATEGORY_INFO[category];
    const channels = resolveChannels(category, stored);
    return { category, label: info.label, description: info.description, locked: info.locked, inApp: channels.inApp, email: channels.email };
  }
}
