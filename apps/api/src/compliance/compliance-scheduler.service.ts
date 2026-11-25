import { Injectable, Logger } from '@nestjs/common';
import { Cron } from '@nestjs/schedule';
import { PrismaService } from '@growthplug-care/db';
import { startOfUtcDay } from '@growthplug-care/shared-utils';
import { WORKABLE_ACTION_STATUSES, type PermissionKey } from '@growthplug-care/shared-types';
import { AccessService } from '../access/access.service';
import { NotificationsService } from '../notifications/notifications.service';
import { TasksService } from '../tasks/tasks.service';
import { ESCALATE_ACTION_AFTER_OVERDUE_DAYS, REPEAT_ESCALATION_AFTER_DAYS } from '../actions/constants/action.constants';
import { COMPLIANCE_ASSIGNMENT_ENTITY, ESCALATE_AFTER_OVERDUE_DAYS, REVIEW_LEAD_DAYS } from './constants/compliance.constants';

const REMINDER_WINDOW_DAYS = 3;
const DAY_MS = 86_400_000;

/**
 * Daily sweep: raises review tasks that are about to fall due, reminds owners,
 * and escalates reviews that have been overdue for a week to the people who approve.
 */
@Injectable()
export class ComplianceSchedulerService {
  private readonly logger = new Logger(ComplianceSchedulerService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly tasks: TasksService,
    private readonly notifications: NotificationsService,
    private readonly access: AccessService,
  ) {}

  @Cron('0 6 * * *')
  async scheduledSweep(): Promise<void> {
    // On Render and Cloud Run instances sleep or scale to zero, so the sweep is triggered over HTTP
    // (POST /cron/compliance-sweep) and the in-process timer is switched off to avoid running twice.
    if (process.env['INTERNAL_CRON'] === 'false') return;
    const result = await this.sweep();
    this.logger.log(`Compliance sweep: ${result.created} tasks raised, ${result.reminded} reminders, ${result.escalated} escalations`);
  }

  async sweep(now = new Date()) {
    const today = startOfUtcDay(now);
    return { created: await this.raiseDueTasks(today), reminded: await this.remind(today), escalated: (await this.escalate(today)) + (await this.escalateActions(today)) };
  }

  private async raiseDueTasks(today: Date): Promise<number> {
    const horizon = new Date(today.getTime() + REVIEW_LEAD_DAYS * DAY_MS);
    const due = await this.prisma.complianceAssignment.findMany({
      where: { ownerId: { not: null }, nextReviewDate: { lte: horizon }, status: { not: 'NOT_APPLICABLE' }, requirement: { isActive: true, deletedAt: null } },
      include: { requirement: { select: { title: true, reference: true } } },
    });
    let created = 0;
    for (const assignment of due) {
      const [openTask, pendingReview] = await Promise.all([
        this.prisma.task.count({ where: { sourceType: COMPLIANCE_ASSIGNMENT_ENTITY, sourceId: assignment.id, type: 'COMPLIANCE_REVIEW', status: { in: ['OPEN', 'IN_PROGRESS'] } } }),
        this.prisma.complianceReview.count({ where: { assignmentId: assignment.id, approvalStatus: 'PENDING' } }),
      ]);
      if (openTask || pendingReview) continue;
      await this.tasks.createRecord(assignment.organisationId, {
        type: 'COMPLIANCE_REVIEW',
        title: `Review: ${assignment.requirement.title}`,
        description: `Compliance requirement ${assignment.requirement.reference}`,
        careHomeId: assignment.careHomeId,
        assigneeId: assignment.ownerId,
        dueDate: assignment.nextReviewDate,
        sourceType: COMPLIANCE_ASSIGNMENT_ENTITY,
        sourceId: assignment.id,
      });
      created++;
    }
    return created;
  }

  private async remind(today: Date): Promise<number> {
    const soon = new Date(today.getTime() + REMINDER_WINDOW_DAYS * DAY_MS);
    const tasks = await this.prisma.task.findMany({
      where: {
        type: { in: ['COMPLIANCE_REVIEW', 'AUDIT', 'CORRECTIVE_ACTION'] },
        status: { in: ['OPEN', 'IN_PROGRESS'] },
        assigneeId: { not: null },
        dueDate: { lte: soon },
        OR: [{ lastReminderAt: null }, { lastReminderAt: { lt: today } }],
      },
    });
    for (const task of tasks) {
      const overdue = !!task.dueDate && task.dueDate < today;
      await this.notifications.notify(task.organisationId, [task.assigneeId], {
        type: overdue ? 'task.overdue' : 'task.due-soon',
        title: overdue ? 'A task is overdue' : 'A task is due soon',
        body: task.title,
        link: this.linkFor(task),
      });
    }
    await this.prisma.task.updateMany({ where: { id: { in: tasks.map((task) => task.id) } }, data: { lastReminderAt: new Date() } });
    return tasks.length;
  }

  private async escalate(today: Date): Promise<number> {
    const cutoff = new Date(today.getTime() - ESCALATE_AFTER_OVERDUE_DAYS * DAY_MS);
    const tasks = await this.prisma.task.findMany({
      where: { type: { in: ['COMPLIANCE_REVIEW', 'AUDIT', 'CORRECTIVE_ACTION'] }, status: { in: ['OPEN', 'IN_PROGRESS'] }, dueDate: { lt: cutoff }, careHomeId: { not: null } },
    });
    for (const task of tasks) {
      const approvers = await this.access.usersWithPermission(task.organisationId, this.approverKey(task.type), task.careHomeId);
      await this.notifications.notify(task.organisationId, approvers.filter((id) => id !== task.assigneeId), {
        type: 'task.escalated',
        title: 'Something is more than a week overdue',
        body: task.title,
        link: this.linkFor(task),
      });
    }
    return tasks.length;
  }

  /**
   * Actions overdue by a week go to their manager and the people who assign work. This covers actions with
   * no owner (and so no task). The same people are not told again for six days.
   */
  private async escalateActions(today: Date): Promise<number> {
    const cutoff = new Date(today.getTime() - ESCALATE_ACTION_AFTER_OVERDUE_DAYS * DAY_MS);
    const repeatAfter = new Date(today.getTime() - REPEAT_ESCALATION_AFTER_DAYS * DAY_MS);
    const actions = await this.prisma.correctiveAction.findMany({ where: { status: { in: WORKABLE_ACTION_STATUSES as never[] }, dueDate: { lt: cutoff } } });
    let sent = 0;
    for (const action of actions) {
      const link = `/actions/detail/?id=${action.id}`;
      const assigners = await this.access.usersWithPermission(action.organisationId, 'correctiveAction:assign', action.careHomeId);
      const recipients = [...new Set([...assigners, ...(action.managerId ? [action.managerId] : [])])].filter((id) => id !== action.ownerId);
      const already = await this.prisma.notification.findMany({ where: { type: 'action.escalated', link, createdAt: { gt: repeatAfter } }, select: { userId: true } });
      const told = new Set(already.map((entry) => entry.userId));
      const fresh = recipients.filter((id) => !told.has(id));
      if (!fresh.length) continue;
      await this.notifications.notify(action.organisationId, fresh, { type: 'action.escalated', title: 'A corrective action is more than a week overdue', body: action.title, link });
      sent++;
    }
    return sent;
  }

  private approverKey(type: string): PermissionKey {
    if (type === 'AUDIT') return 'audit:approve';
    return type === 'CORRECTIVE_ACTION' ? 'correctiveAction:assign' : 'compliance:approve';
  }

  private linkFor(task: { sourceType: string | null; sourceId: string | null }): string {
    if (task.sourceType === 'Audit') return `/audits/detail/?id=${task.sourceId}`;
    if (task.sourceType === 'CorrectiveAction') return `/actions/detail/?id=${task.sourceId}`;
    if (task.sourceType === 'Incident') return `/incidents/detail/?id=${task.sourceId}`;
    if (task.sourceType === 'SafeguardingCase') return `/safeguarding/detail/?id=${task.sourceId}`;
    if (task.sourceType === 'Risk') return `/risks/detail/?id=${task.sourceId}`;
    if (task.sourceType === 'Complaint') return `/complaints/detail/?id=${task.sourceId}`;
    if (task.sourceType === 'Document') return `/documents/detail/?id=${task.sourceId}`;
    if (task.sourceType === 'DocumentAcknowledgement') return '/documents/acknowledgements/';
    if (task.sourceType === 'Resident') return `/residents/detail/?id=${task.sourceId}`;
    if (task.sourceType === 'CarePlan') return `/care/plans/detail/?id=${task.sourceId}`;
    if (task.sourceType === 'WorkOrder') return `/maintenance/detail/?id=${task.sourceId}`;
    if (task.sourceType === 'Asset') return `/assets/detail/?id=${task.sourceId}`;
    if (task.sourceType === 'CleaningCheck') return `/housekeeping/checks/detail/?id=${task.sourceId}`;
    if (task.sourceType === 'IpcOutbreak') return `/housekeeping/outbreaks/detail/?id=${task.sourceId}`;
    if (task.sourceType === 'PurchaseRequest') return `/procurement/detail/?id=${task.sourceId}`;
    if (task.sourceType === 'PurchaseOrder') return `/procurement/orders/detail/?id=${task.sourceId}`;
    if (task.sourceType === 'BusinessContract') return `/business/contracts/detail/?id=${task.sourceId}`;
    if (task.sourceType === 'PreparednessCheck') return `/continuity/?tab=checks&ref=${task.sourceId}`;
    if (task.sourceType === 'ContinuityPlan') return `/continuity/detail/?id=${task.sourceId}`;
    if (task.sourceType === 'TransportBooking') return `/transport/bookings/detail/?id=${task.sourceId}`;
    if (task.sourceType === 'Vehicle') return `/transport/detail/?id=${task.sourceId}`;
    return `/compliance/detail/?id=${task.sourceId}`;
  }
}
