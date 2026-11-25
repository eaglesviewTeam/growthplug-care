import { Injectable, Logger } from '@nestjs/common';
import { Cron } from '@nestjs/schedule';
import { PrismaService } from '@growthplug-care/db';
import { formatUtcDate } from './helpers/complaint-format.helper';
import { AccessService } from '../access/access.service';
import { ActivityService } from '../activity/activity.service';
import { NotificationsService } from '../notifications/notifications.service';
import { COMPLAINT_ENTITY, OPEN_COMPLAINT_STATUSES } from './constants/complaint.constants';
import { computeDeadline } from './helpers/complaint-deadline.helper';

/** Daily sweep: reminds handlers about deadlines that are close, and their managers once one is missed. */
@Injectable()
export class ComplaintsSchedulerService {
  private readonly logger = new Logger(ComplaintsSchedulerService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly access: AccessService,
    private readonly notifications: NotificationsService,
    private readonly activity: ActivityService,
  ) {}

  @Cron('30 6 * * *')
  async scheduledSweep(): Promise<void> {
    // Triggered over HTTP (POST /cron/complaint-sweep) where the process sleeps; see INTERNAL_CRON.
    if (process.env['INTERNAL_CRON'] === 'false') return;
    const result = await this.sweep();
    this.logger.log(`Complaint sweep: ${result.reminded} reminders`);
  }

  async sweep(now = new Date()): Promise<{ reminded: number }> {
    const open = await this.prisma.complaint.findMany({
      where: { status: { in: [...OPEN_COMPLAINT_STATUSES] as never[] } },
      include: { careHome: { select: { homeManagerId: true } } },
    });
    let reminded = 0;
    for (const complaint of open) {
      const deadline = computeDeadline(complaint, now);
      if (deadline.state !== 'DUE_SOON' && deadline.state !== 'OVERDUE') continue;
      // One reminder per deadline and state: the wording names the due date, so a reopened complaint reminds afresh.
      const label = deadline.next === 'ACKNOWLEDGEMENT' ? 'acknowledgement' : 'response';
      const marker = `Reminder sent: ${label} due ${formatUtcDate(deadline.nextDate as Date)} is ${deadline.state === 'OVERDUE' ? 'overdue' : 'due soon'}`;
      if (await this.prisma.activityEntry.count({ where: { organisationId: complaint.organisationId, entityType: COMPLAINT_ENTITY, entityId: complaint.id, body: marker } })) continue;

      const assigners = complaint.handlerId ? [] : await this.access.usersWithPermission(complaint.organisationId, 'complaint:assign', complaint.careHomeId);
      const recipients = [
        ...(complaint.handlerId ? [complaint.handlerId] : assigners),
        ...(deadline.state === 'OVERDUE' && complaint.careHome.homeManagerId ? [complaint.careHome.homeManagerId] : []),
      ];
      await this.notifications.notify(complaint.organisationId, recipients, {
        type: deadline.state === 'OVERDUE' ? 'complaint.overdue' : 'complaint.due_soon',
        title: deadline.state === 'OVERDUE' ? `A complaint ${label} is overdue` : `A complaint ${label} is due soon`,
        body: complaint.reference,
        link: `/complaints/detail/?id=${complaint.id}`,
      });
      await this.activity.add(null, complaint.organisationId, COMPLAINT_ENTITY, complaint.id, marker, 'SYSTEM');
      reminded++;
    }
    return { reminded };
  }
}
