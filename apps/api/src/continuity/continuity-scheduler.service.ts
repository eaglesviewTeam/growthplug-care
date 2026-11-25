import { Injectable, Logger } from '@nestjs/common';
import { Cron } from '@nestjs/schedule';
import { PrismaService } from '@growthplug-care/db';
import { startOfUtcDay } from '@growthplug-care/shared-utils';
import { ActivityService } from '../activity/activity.service';
import { NotificationsService } from '../notifications/notifications.service';
import { TasksService } from '../tasks/tasks.service';
import { CHECK_DUE_SOON_DAYS, CONTINUITY_PLAN_ENTITY, PLAN_REMINDER_LEAD_DAYS, PREPAREDNESS_CHECK_ENTITY } from './constants/continuity.constants';
import { addDays } from './helpers/continuity-due.helper';

const isoDay = (date: Date) => date.toISOString().slice(0, 10);

export interface ContinuitySweepResult {
  tasksCreated: number;
  remindersSent: number;
}

/**
 * Daily sweep. Each reminder names the date it is about, so it is sent once per due date:
 * a check that is done and comes round again gets fresh reminders.
 */
@Injectable()
export class ContinuitySchedulerService {
  private readonly logger = new Logger(ContinuitySchedulerService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly tasks: TasksService,
    private readonly notifications: NotificationsService,
    private readonly activity: ActivityService,
  ) {}

  @Cron('25 6 * * *')
  async scheduledSweep(): Promise<void> {
    // Triggered over HTTP (POST /cron/continuity-sweep) where the process sleeps; see INTERNAL_CRON.
    if (process.env['INTERNAL_CRON'] === 'false') return;
    const result = await this.sweep();
    this.logger.log(`Continuity sweep: ${result.tasksCreated} tasks, ${result.remindersSent} reminders`);
  }

  async sweep(now = new Date()): Promise<ContinuitySweepResult> {
    const checks = await this.sweepChecks(now);
    const plans = await this.sweepPlans(now);
    return { tasksCreated: checks.tasksCreated, remindersSent: checks.remindersSent + plans.remindersSent };
  }

  private async sweepChecks(now: Date): Promise<ContinuitySweepResult> {
    const today = startOfUtcDay(now);
    const due = await this.prisma.preparednessCheck.findMany({
      where: { isActive: true, nextDueAt: { lt: addDays(today, CHECK_DUE_SOON_DAYS + 1) } },
      include: { careHome: { select: { homeManagerId: true } } },
    });
    let tasksCreated = 0;
    let remindersSent = 0;
    for (const check of due) {
      const assigneeId = check.assigneeId ?? check.careHome.homeManagerId;
      const existingTask = await this.prisma.task.count({ where: { organisationId: check.organisationId, sourceType: PREPAREDNESS_CHECK_ENTITY, sourceId: check.id, type: 'CONTINUITY', dueDate: check.nextDueAt } });
      if (!existingTask) {
        await this.tasks.createRecord(check.organisationId, { type: 'CONTINUITY', title: check.title, description: 'Preparedness check due', careHomeId: check.careHomeId, assigneeId, dueDate: check.nextDueAt, sourceType: PREPAREDNESS_CHECK_ENTITY, sourceId: check.id });
        tasksCreated++;
        if (assigneeId) {
          await this.notifications.notify(check.organisationId, [assigneeId], { type: 'continuity.check_due', title: 'A preparedness check is due', body: check.title, link: '/continuity/?tab=checks' });
          remindersSent++;
        }
      }
      if (check.nextDueAt < today && check.careHome.homeManagerId) {
        const marker = `Overdue reminder sent for ${isoDay(check.nextDueAt)}`;
        if (!(await this.hasMarker(check.organisationId, PREPAREDNESS_CHECK_ENTITY, check.id, marker))) {
          await this.notifications.notify(check.organisationId, [check.careHome.homeManagerId], { type: 'continuity.check_overdue', title: 'A preparedness check is overdue', body: check.title, link: '/continuity/?tab=checks' });
          await this.activity.add(null, check.organisationId, PREPAREDNESS_CHECK_ENTITY, check.id, marker, 'SYSTEM');
          remindersSent++;
        }
      }
    }
    return { tasksCreated, remindersSent };
  }

  private async sweepPlans(now: Date): Promise<ContinuitySweepResult> {
    const horizon = addDays(startOfUtcDay(now), PLAN_REMINDER_LEAD_DAYS + 1);
    const plans = await this.prisma.continuityPlan.findMany({ where: { status: 'ACTIVE', OR: [{ nextTestDue: { lt: horizon } }, { reviewDate: { lt: horizon } }] } });
    let remindersSent = 0;
    for (const plan of plans) {
      const reminders: Array<{ date: Date | null; label: string; title: string }> = [
        { date: plan.nextTestDue, label: 'test', title: 'A continuity plan is due to be tested' },
        { date: plan.reviewDate, label: 'review', title: 'A continuity plan is due for review' },
      ];
      for (const reminder of reminders) {
        if (!reminder.date || reminder.date >= horizon) continue;
        const marker = `Reminder sent: ${reminder.label} due ${isoDay(reminder.date)}`;
        if (await this.hasMarker(plan.organisationId, CONTINUITY_PLAN_ENTITY, plan.id, marker)) continue;
        await this.notifications.notify(plan.organisationId, [plan.ownerId], { type: 'continuity.plan_due', title: reminder.title, body: plan.reference, link: `/continuity/detail/?id=${plan.id}` });
        await this.activity.add(null, plan.organisationId, CONTINUITY_PLAN_ENTITY, plan.id, marker, 'SYSTEM');
        remindersSent++;
      }
    }
    return { tasksCreated: 0, remindersSent };
  }

  private async hasMarker(organisationId: string, entityType: string, entityId: string, body: string): Promise<boolean> {
    return (await this.prisma.activityEntry.count({ where: { organisationId, entityType, entityId, body } })) > 0;
  }
}
