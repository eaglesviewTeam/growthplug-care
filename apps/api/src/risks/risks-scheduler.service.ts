import { Injectable, Logger } from '@nestjs/common';
import { Cron } from '@nestjs/schedule';
import { PrismaService } from '@growthplug-care/db';
import { startOfUtcDay } from '@growthplug-care/shared-utils';
import { REVIEW_REMINDER_DAYS } from '@growthplug-care/shared-types';
import { NotificationsService } from '../notifications/notifications.service';
import { TasksService } from '../tasks/tasks.service';
import { REMINDER_REPEAT_DAYS, REVIEWED_RISK_STATUSES, RISK_ENTITY, RISK_OVERDUE_NOTIFICATION, RISK_REMINDER_NOTIFICATION } from './constants/risk.constants';

const DAY_MS = 86_400_000;

/**
 * Daily sweep. Owners are reminded when a review is a week away or late, and one task is raised the
 * first time a review is overdue. Running it twice in a day changes nothing.
 */
@Injectable()
export class RisksSchedulerService {
  private readonly logger = new Logger(RisksSchedulerService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly tasks: TasksService,
    private readonly notifications: NotificationsService,
  ) {}

  @Cron('30 6 * * *')
  async scheduledSweep(): Promise<void> {
    // Same switch as the compliance sweep: on Render and Cloud Run the sweep arrives over HTTP instead.
    if (process.env['INTERNAL_CRON'] === 'false') return;
    const result = await this.sweep();
    this.logger.log(`Risk sweep: ${result.reminded} reminders, ${result.tasksRaised} tasks raised`);
  }

  async sweep(now = new Date()) {
    const today = startOfUtcDay(now);
    const horizon = new Date(today.getTime() + REVIEW_REMINDER_DAYS * DAY_MS);
    const repeatAfter = new Date(today.getTime() - REMINDER_REPEAT_DAYS * DAY_MS);
    const due = await this.prisma.risk.findMany({
      where: { status: { in: REVIEWED_RISK_STATUSES as unknown as never[] }, reviewDate: { lte: horizon } },
      select: { id: true, organisationId: true, careHomeId: true, title: true, reference: true, ownerId: true, reviewDate: true },
    });
    let reminded = 0;
    let tasksRaised = 0;
    for (const risk of due) {
      const overdue = risk.reviewDate < today;
      const link = `/risks/detail/?id=${risk.id}`;
      const type = overdue ? RISK_OVERDUE_NOTIFICATION : RISK_REMINDER_NOTIFICATION;
      const recent = await this.prisma.notification.count({ where: { userId: risk.ownerId, link, type: { in: [RISK_OVERDUE_NOTIFICATION, RISK_REMINDER_NOTIFICATION] }, createdAt: { gt: repeatAfter } } });
      if (!recent) {
        await this.notifications.notify(risk.organisationId, [risk.ownerId], { type, title: overdue ? 'A risk review is overdue' : 'A risk review is due soon', body: risk.title, link });
        reminded++;
      }
      if (overdue && (await this.raiseTaskOnce(risk))) tasksRaised++;
    }
    return { reminded, tasksRaised };
  }

  private async raiseTaskOnce(risk: { id: string; organisationId: string; careHomeId: string; title: string; reference: string; ownerId: string; reviewDate: Date }): Promise<boolean> {
    // Any earlier task for this risk, open or finished, counts: a review that was done and went late again gets a new one only after it was reviewed (the review date moves).
    const existing = await this.prisma.task.count({ where: { sourceType: RISK_ENTITY, sourceId: risk.id, type: 'RISK', createdAt: { gte: risk.reviewDate } } });
    if (existing) return false;
    await this.tasks.createRecord(risk.organisationId, { type: 'RISK', title: `Review risk: ${risk.title}`, description: risk.reference, careHomeId: risk.careHomeId, assigneeId: risk.ownerId, dueDate: risk.reviewDate, sourceType: RISK_ENTITY, sourceId: risk.id });
    return true;
  }
}
