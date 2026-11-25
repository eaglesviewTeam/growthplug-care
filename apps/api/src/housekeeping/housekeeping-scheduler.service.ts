import { Injectable, Logger } from '@nestjs/common';
import { Cron } from '@nestjs/schedule';
import { PrismaService, Prisma } from '@growthplug-care/db';
import { startOfUtcDay } from '@growthplug-care/shared-utils';
import { AccessService } from '../access/access.service';
import { ActivityService } from '../activity/activity.service';
import { NotificationsService } from '../notifications/notifications.service';
import { TasksService } from '../tasks/tasks.service';
import { CLEANING_CHECK_ENTITY, DAY_MS, OVERDUE_REMINDER_MARKER } from './constants/housekeeping.constants';
import { blankResults } from './helpers/cleaning-score.helper';
import { toChecklist } from './helpers/housekeeping.mapper';

/**
 * Daily sweep. It turns each schedule that has come due into a check (and a task for whoever does it), then tells the
 * home manager once about every check that was due before today and still has not been done.
 */
@Injectable()
export class HousekeepingSchedulerService {
  private readonly logger = new Logger(HousekeepingSchedulerService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly access: AccessService,
    private readonly tasks: TasksService,
    private readonly notifications: NotificationsService,
    private readonly activity: ActivityService,
  ) {}

  @Cron('15 6 * * *')
  async scheduledSweep(): Promise<void> {
    // Triggered over HTTP (POST /cron/housekeeping-sweep) where the process sleeps; see INTERNAL_CRON.
    if (process.env['INTERNAL_CRON'] === 'false') return;
    const result = await this.sweep();
    this.logger.log(`Housekeeping sweep: ${result.created} checks created, ${result.reminded} overdue reminders`);
  }

  async sweep(now = new Date()): Promise<{ created: number; reminded: number }> {
    const today = startOfUtcDay(now);
    return { created: await this.createDueChecks(today), reminded: await this.remindAboutOverdue(today) };
  }

  private async createDueChecks(today: Date): Promise<number> {
    const endOfToday = new Date(today.getTime() + DAY_MS);
    const schedules = await this.prisma.cleaningSchedule.findMany({
      where: { isActive: true, nextDueAt: { lt: endOfToday }, careHome: { operatingStatus: { not: 'CLOSED' } } },
    });
    let created = 0;
    for (const schedule of schedules) {
      const dueOn = schedule.nextDueAt;
      const existing = await this.prisma.cleaningCheck.count({ where: { scheduleId: schedule.id, scheduledFor: dueOn } });
      if (!existing) {
        const check = await this.prisma.cleaningCheck.create({
          data: {
            organisationId: schedule.organisationId,
            careHomeId: schedule.careHomeId,
            scheduleId: schedule.id,
            area: schedule.area,
            scheduledFor: dueOn,
            results: blankResults(toChecklist(schedule.checklist)) as unknown as Prisma.InputJsonValue,
            createdBy: { id: 'system', name: 'GrowthPlug Care System' },
          },
        });
        created++;
        if (schedule.assigneeId) {
          await this.tasks.createRecord(schedule.organisationId, { type: 'HOUSEKEEPING', title: `Cleaning check: ${schedule.area}`, description: schedule.title, careHomeId: schedule.careHomeId, assigneeId: schedule.assigneeId, dueDate: dueOn, sourceType: CLEANING_CHECK_ENTITY, sourceId: check.id });
          await this.notifications.notify(schedule.organisationId, [schedule.assigneeId], { type: 'housekeeping.check_due', title: 'A cleaning check is ready for you', body: schedule.area, link: `/housekeeping/checks/detail/?id=${check.id}` });
        }
      }
      // Move on past today, so a schedule that was missed for a while makes one overdue check, not a pile.
      let next = new Date(dueOn.getTime() + schedule.frequencyDays * DAY_MS);
      while (next.getTime() < endOfToday.getTime()) next = new Date(next.getTime() + schedule.frequencyDays * DAY_MS);
      await this.prisma.cleaningSchedule.update({ where: { id: schedule.id }, data: { nextDueAt: next } });
    }
    return created;
  }

  private async remindAboutOverdue(today: Date): Promise<number> {
    const overdue = await this.prisma.cleaningCheck.findMany({
      where: { completedAt: null, scheduledFor: { lt: today }, careHome: { operatingStatus: { not: 'CLOSED' } } },
      include: { careHome: { select: { homeManagerId: true } } },
    });
    let reminded = 0;
    for (const check of overdue) {
      if (await this.prisma.activityEntry.count({ where: { organisationId: check.organisationId, entityType: CLEANING_CHECK_ENTITY, entityId: check.id, body: OVERDUE_REMINDER_MARKER } })) continue;
      const recipients = check.careHome.homeManagerId ? [check.careHome.homeManagerId] : await this.access.usersWithPermission(check.organisationId, 'housekeeping:verify', check.careHomeId);
      await this.notifications.notify(check.organisationId, recipients, { type: 'housekeeping.check_overdue', title: 'A cleaning check is overdue', body: check.area, link: `/housekeeping/checks/detail/?id=${check.id}` });
      await this.activity.add(null, check.organisationId, CLEANING_CHECK_ENTITY, check.id, OVERDUE_REMINDER_MARKER, 'SYSTEM');
      reminded++;
    }
    return reminded;
  }
}
