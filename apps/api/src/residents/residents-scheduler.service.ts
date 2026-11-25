import { Injectable, Logger } from '@nestjs/common';
import { Cron } from '@nestjs/schedule';
import { PrismaService } from '@growthplug-care/db';
import { OCCUPYING_RESIDENT_STATUSES } from '@growthplug-care/shared-types';
import { AccessService } from '../access/access.service';
import { ActivityService } from '../activity/activity.service';
import { NotificationsService } from '../notifications/notifications.service';
import { TasksService } from '../tasks/tasks.service';
import { DAY_MS, DOLS_WARNING_DAYS, RESIDENT_AUTHORISATION_NOTIFICATION_TITLE, RESIDENT_DETAIL_LINK, RESIDENT_ENTITY, RESIDENT_TASK_TITLE } from './constants/resident.constants';

/** Daily sweep: reminds the key worker and home manager when a deprivation of liberty authorisation is close to ending. */
@Injectable()
export class ResidentsSchedulerService {
  private readonly logger = new Logger(ResidentsSchedulerService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly access: AccessService,
    private readonly notifications: NotificationsService,
    private readonly activity: ActivityService,
    private readonly tasks: TasksService,
  ) {}

  @Cron('20 6 * * *')
  async scheduledSweep(): Promise<void> {
    // Triggered over HTTP (POST /cron/resident-sweep) where the process sleeps; see INTERNAL_CRON.
    if (process.env['INTERNAL_CRON'] === 'false') return;
    const result = await this.sweep();
    this.logger.log(`Resident sweep: ${result.reminded} authorisation reminders`);
  }

  async sweep(now = new Date()): Promise<{ reminded: number }> {
    const horizon = new Date(now.getTime() + DOLS_WARNING_DAYS * DAY_MS);
    const residents = await this.prisma.resident.findMany({
      where: { status: { in: OCCUPYING_RESIDENT_STATUSES as never[] }, dolsInPlace: true, dolsExpiry: { not: null, lte: horizon } },
      include: { careHome: { select: { homeManagerId: true } } },
    });
    let reminded = 0;
    for (const resident of residents) {
      const expiry = (resident.dolsExpiry as Date).toISOString().slice(0, 10);
      // One reminder per resident and expiry date: a renewed authorisation has a new date and so reminds afresh.
      const marker = `Reminder sent: authorisation ending ${expiry}`;
      if (await this.prisma.activityEntry.count({ where: { organisationId: resident.organisationId, entityType: RESIDENT_ENTITY, entityId: resident.id, body: marker } })) continue;

      const assigners = resident.keyWorkerId || resident.careHome.homeManagerId ? [] : await this.access.usersWithPermission(resident.organisationId, 'resident:assign', resident.careHomeId);
      const recipients = [resident.keyWorkerId, resident.careHome.homeManagerId, ...assigners].filter((id): id is string => !!id);
      // Generic wording: the notification names a reference, never the person or the reason for the authorisation.
      await this.notifications.notify(resident.organisationId, recipients, {
        type: 'resident.authorisation',
        title: RESIDENT_AUTHORISATION_NOTIFICATION_TITLE,
        body: resident.reference,
        link: `${RESIDENT_DETAIL_LINK}${resident.id}`,
      });
      const assignee = resident.keyWorkerId ?? resident.careHome.homeManagerId;
      if (assignee) {
        await this.tasks.createRecord(resident.organisationId, {
          type: 'CARE',
          title: RESIDENT_TASK_TITLE,
          description: resident.reference,
          careHomeId: resident.careHomeId,
          assigneeId: assignee,
          dueDate: resident.dolsExpiry,
          sourceType: RESIDENT_ENTITY,
          sourceId: resident.id,
        });
      }
      await this.activity.add(null, resident.organisationId, RESIDENT_ENTITY, resident.id, marker, 'SYSTEM');
      reminded++;
    }
    return { reminded };
  }
}
