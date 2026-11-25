import { Injectable, Logger } from '@nestjs/common';
import { Cron } from '@nestjs/schedule';
import { PrismaService } from '@growthplug-care/db';
import { startOfUtcDay } from '@growthplug-care/shared-utils';
import type { KitchenCheckType } from '@growthplug-care/shared-types';
import { AccessService } from '../access/access.service';
import { ActivityService } from '../activity/activity.service';
import { NotificationsService } from '../notifications/notifications.service';
import { DAY_MS, MENU_ENTITY, MISSING_CHECKS_MARKER } from './constants/catering.constants';
import { missingDailyChecks } from './helpers/kitchen-check.helper';
import { pickMenuFor } from './helpers/menu.helper';

/**
 * Evening sweep. A home with a published menu is expected to have logged its opening and closing kitchen checks today.
 * When one is missing the home manager and catering leads are told, once per home per day.
 */
@Injectable()
export class CateringSchedulerService {
  private readonly logger = new Logger(CateringSchedulerService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly access: AccessService,
    private readonly notifications: NotificationsService,
    private readonly activity: ActivityService,
  ) {}

  @Cron('30 17 * * *')
  async scheduledSweep(): Promise<void> {
    // Triggered over HTTP (POST /cron/catering-sweep) where the process sleeps; see INTERNAL_CRON.
    if (process.env['INTERNAL_CRON'] === 'false') return;
    const result = await this.sweep();
    this.logger.log(`Catering sweep: ${result.reminded} homes reminded`);
  }

  async sweep(now = new Date()): Promise<{ reminded: number }> {
    const today = startOfUtcDay(now);
    const day = today.toISOString().slice(0, 10);
    const menus = await this.prisma.menu.findMany({ where: { status: 'PUBLISHED', startDate: { lte: today } }, select: { id: true, organisationId: true, careHomeId: true, startDate: true, endDate: true } });
    const homes = await this.prisma.careHome.findMany({ where: { operatingStatus: { not: 'CLOSED' } }, select: { id: true, organisationId: true, homeManagerId: true } });
    const checks = await this.prisma.kitchenCheck.findMany({ where: { checkType: { in: ['OPENING', 'CLOSING'] }, recordedAt: { gte: today, lt: new Date(today.getTime() + DAY_MS) } }, select: { careHomeId: true, checkType: true } });
    let reminded = 0;
    for (const home of homes) {
      const menu = pickMenuFor(menus.filter((entry) => entry.organisationId === home.organisationId), home.id, today);
      if (!menu) continue;
      const recorded = checks.filter((check) => check.careHomeId === home.id).map((check) => check.checkType as KitchenCheckType);
      if (!missingDailyChecks(recorded, true).length) continue;
      const marker = `${MISSING_CHECKS_MARKER}: ${day} home ${home.id}`;
      if (await this.prisma.activityEntry.count({ where: { organisationId: home.organisationId, entityType: MENU_ENTITY, entityId: menu.id, body: marker } })) continue;
      const leads = await this.access.usersWithPermission(home.organisationId, 'catering:publish', home.id);
      await this.notifications.notify(home.organisationId, [...leads, ...(home.homeManagerId ? [home.homeManagerId] : [])], {
        type: 'catering.checks_missing',
        title: 'Kitchen checks have not been recorded today',
        body: 'Opening and closing checks',
        link: '/catering/kitchen-checks/',
      });
      await this.activity.add(null, home.organisationId, MENU_ENTITY, menu.id, marker, 'SYSTEM');
      reminded++;
    }
    return { reminded };
  }
}
