import { Injectable, Logger } from '@nestjs/common';
import { Cron } from '@nestjs/schedule';
import { PrismaService } from '@growthplug-care/db';
import { startOfUtcDay } from '@growthplug-care/shared-utils';
import { ActivityService } from '../activity/activity.service';
import { NotificationsService } from '../notifications/notifications.service';
import { TasksService } from '../tasks/tasks.service';
import { ASSESSED_EMPLOYMENT_STATUSES, MAX_ASSESSED_PEOPLE, SWEEP_CRON, WORKFORCE_ENTITY, WORKFORCE_TASK_SOURCE } from './constants/workforce.constants';
import { WORKFORCE_USER_SELECT } from './helpers/workforce-user.select';
import type { WorkforceUserRow } from './interfaces/workforce-people.interface';
import { WorkforceAssessmentService } from './workforce-assessment.service';

const formatDate = (value: Date) => value.toISOString().slice(0, 10);

/**
 * Daily sweep: tells people and their managers when training or a professional registration is close to
 * expiry or has expired, and keeps one task per person and course until a new completion is recorded.
 * Each item is reported once per state and expiry date, recorded as a system note on the person.
 */
@Injectable()
export class WorkforceSchedulerService {
  private readonly logger = new Logger(WorkforceSchedulerService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly assessment: WorkforceAssessmentService,
    private readonly notifications: NotificationsService,
    private readonly activity: ActivityService,
    private readonly tasks: TasksService,
  ) {}

  @Cron(SWEEP_CRON)
  async scheduledSweep(): Promise<void> {
    // Triggered over HTTP (POST /cron/workforce-sweep) where the process sleeps; see INTERNAL_CRON.
    if (process.env['INTERNAL_CRON'] === 'false') return;
    const result = await this.sweep();
    this.logger.log(`Workforce sweep: ${result.notified} notifications, ${result.tasks} tasks`);
  }

  async sweep(now = new Date()): Promise<{ notified: number; tasks: number }> {
    const today = startOfUtcDay(now);
    let notified = 0;
    let tasks = 0;
    const organisations = await this.prisma.organisation.findMany({ select: { id: true } });
    for (const organisation of organisations) {
      const users = await this.prisma.user.findMany({
        where: { organisationId: organisation.id, accountStatus: { not: 'DEACTIVATED' }, employmentStatus: { in: [...ASSESSED_EMPLOYMENT_STATUSES] as never[] } },
        select: WORKFORCE_USER_SELECT,
        take: MAX_ASSESSED_PEOPLE,
      });
      for (const person of await this.assessment.assess(organisation.id, users as WorkforceUserRow[], today)) {
        const recipients = [person.user.id, ...(person.user.reportingManager ? [person.user.reportingManager.id] : [])];
        for (const requirement of person.assessment.requirements) {
          if ((requirement.status !== 'EXPIRING' && requirement.status !== 'EXPIRED') || !requirement.expiresAt) continue;
          const expired = requirement.status === 'EXPIRED';
          const marker = `Reminder sent: ${requirement.course.name} ${expired ? 'expired' : 'expires'} ${formatDate(requirement.expiresAt)}`;
          if (await this.alreadySent(organisation.id, person.user.id, marker)) continue;
          await this.notifications.notify(organisation.id, recipients, {
            type: expired ? 'training.expired' : 'training.expiring',
            title: expired ? 'Training has expired' : 'Training is due to expire',
            body: requirement.course.name,
            link: person.user.id ? `/workforce/detail/?id=${person.user.id}` : undefined,
          });
          await this.activity.add(null, organisation.id, WORKFORCE_ENTITY, person.user.id, marker, 'SYSTEM');
          notified++;
          const sourceId = `${person.user.id}:${requirement.course.id}`;
          if (!(await this.prisma.task.count({ where: { organisationId: organisation.id, sourceType: WORKFORCE_TASK_SOURCE, sourceId, type: 'TRAINING', status: { in: ['OPEN', 'IN_PROGRESS'] } } }))) {
            await this.tasks.createRecord(organisation.id, { type: 'TRAINING', title: `Renew training: ${requirement.course.name}`, careHomeId: person.placement.homes[0]?.id ?? null, assigneeId: person.user.id, dueDate: requirement.expiresAt, sourceType: WORKFORCE_TASK_SOURCE, sourceId });
            tasks++;
          }
        }
        const soonest = await this.soonestRegistration(organisation.id, person.user.id, today);
        if (soonest) {
          const marker = `Reminder sent: ${soonest.body} registration ${soonest.expiresAt < today ? 'expired' : 'expires'} ${formatDate(soonest.expiresAt)}`;
          if (!(await this.alreadySent(organisation.id, person.user.id, marker))) {
            await this.notifications.notify(organisation.id, recipients, {
              type: soonest.expiresAt < today ? 'registration.expired' : 'registration.expiring',
              title: soonest.expiresAt < today ? 'A professional registration has expired' : 'A professional registration is due to expire',
              body: soonest.body,
              link: `/workforce/detail/?id=${person.user.id}`,
            });
            await this.activity.add(null, organisation.id, WORKFORCE_ENTITY, person.user.id, marker, 'SYSTEM');
            notified++;
          }
        }
      }
    }
    return { notified, tasks };
  }

  private async alreadySent(organisationId: string, userId: string, marker: string): Promise<boolean> {
    return (await this.prisma.activityEntry.count({ where: { organisationId, entityType: WORKFORCE_ENTITY, entityId: userId, body: marker } })) > 0;
  }

  /** The registration that expires first among those expiring within 30 days or already expired. */
  private async soonestRegistration(organisationId: string, userId: string, today: Date): Promise<{ body: string; expiresAt: Date } | null> {
    const horizon = new Date(today.getTime() + 30 * 86_400_000);
    const row = await this.prisma.staffRegistration.findFirst({ where: { organisationId, userId, expiresAt: { not: null, lte: horizon } }, orderBy: { expiresAt: 'asc' }, select: { body: true, expiresAt: true } });
    return row?.expiresAt ? { body: row.body, expiresAt: row.expiresAt } : null;
  }
}
