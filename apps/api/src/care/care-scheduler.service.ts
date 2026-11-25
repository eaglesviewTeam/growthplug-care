import { Injectable, Logger } from '@nestjs/common';
import { Cron } from '@nestjs/schedule';
import { PrismaService } from '@growthplug-care/db';
import { startOfUtcDay } from '@growthplug-care/shared-utils';
import { AccessService } from '../access/access.service';
import { ActivityService } from '../activity/activity.service';
import { NotificationsService } from '../notifications/notifications.service';
import { TasksService } from '../tasks/tasks.service';
import { CARE_PLAN_ENTITY, CARE_TASK_TITLE, CARED_FOR_RESIDENT_STATUSES, IN_USE_PLAN_STATUSES, REVIEW_REMINDER_WINDOW_DAYS } from './constants/care.constants';

const DAY = 86_400_000;
const formatDate = (date: Date) => date.toISOString().slice(0, 10);

/**
 * Daily sweep. Plans whose review date has passed move to "review due". Each plan due within a week, or late,
 * gets one task and one reminder for that review date. Nothing in a task or reminder names the resident.
 */
@Injectable()
export class CareSchedulerService {
  private readonly logger = new Logger(CareSchedulerService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly access: AccessService,
    private readonly tasks: TasksService,
    private readonly notifications: NotificationsService,
    private readonly activity: ActivityService,
  ) {}

  @Cron('40 6 * * *')
  async scheduledSweep(): Promise<void> {
    // Triggered over HTTP (POST /cron/care-sweep) where the process sleeps; see INTERNAL_CRON.
    if (process.env['INTERNAL_CRON'] === 'false') return;
    const result = await this.sweep();
    this.logger.log(`Care sweep: ${result.markedForReview} marked for review, ${result.tasksCreated} tasks, ${result.reminded} reminders`);
  }

  async sweep(now = new Date()): Promise<{ markedForReview: number; tasksCreated: number; reminded: number }> {
    const today = startOfUtcDay(now);
    const window = new Date(today.getTime() + (REVIEW_REMINDER_WINDOW_DAYS + 1) * DAY);
    const plans = await this.prisma.carePlan.findMany({
      where: { status: { in: IN_USE_PLAN_STATUSES as never[] }, reviewDate: { lt: window }, resident: { status: { in: [...CARED_FOR_RESIDENT_STATUSES] as never[] } } },
      include: { resident: { select: { keyWorkerId: true } }, careHome: { select: { homeManagerId: true } } },
    });
    let markedForReview = 0;
    let tasksCreated = 0;
    let reminded = 0;
    for (const plan of plans) {
      const reviewDate = plan.reviewDate as Date;
      if (plan.status === 'ACTIVE' && reviewDate < today) {
        await this.prisma.carePlan.update({ where: { id: plan.id }, data: { status: 'UNDER_REVIEW' } });
        await this.activity.add(null, plan.organisationId, CARE_PLAN_ENTITY, plan.id, 'Review is due', 'SYSTEM');
        markedForReview++;
      }

      const assigneeId = plan.resident.keyWorkerId ?? plan.careHome.homeManagerId;
      const openTask = await this.prisma.task.findFirst({ where: { organisationId: plan.organisationId, sourceType: CARE_PLAN_ENTITY, sourceId: plan.id, type: 'CARE', status: { in: ['OPEN', 'IN_PROGRESS'] }, dueDate: reviewDate }, select: { id: true } });
      if (!openTask) {
        await this.tasks.createRecord(plan.organisationId, { type: 'CARE', title: CARE_TASK_TITLE, description: plan.reference, careHomeId: plan.careHomeId, assigneeId, dueDate: reviewDate, sourceType: CARE_PLAN_ENTITY, sourceId: plan.id });
        tasksCreated++;
      }

      // One reminder per plan and review date: the date is in the note, so a plan reviewed and due again reminds afresh.
      const marker = `Reminder sent: review due ${formatDate(reviewDate)}`;
      if (await this.prisma.activityEntry.count({ where: { organisationId: plan.organisationId, entityType: CARE_PLAN_ENTITY, entityId: plan.id, body: marker } })) continue;
      const recipients = assigneeId ? [assigneeId] : await this.access.usersWithPermission(plan.organisationId, 'clinical:approve', plan.careHomeId);
      await this.notifications.notify(plan.organisationId, recipients, {
        type: reviewDate < today ? 'care.review_overdue' : 'care.review_due',
        title: reviewDate < today ? 'A care plan review is overdue' : 'A care plan review is due soon',
        body: plan.reference,
        link: `/care/plans/detail/?id=${plan.id}`,
      });
      await this.activity.add(null, plan.organisationId, CARE_PLAN_ENTITY, plan.id, marker, 'SYSTEM');
      reminded++;
    }
    return { markedForReview, tasksCreated, reminded };
  }
}
