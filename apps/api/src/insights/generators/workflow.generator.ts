import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '@growthplug-care/db';
import { WORKABLE_ACTION_STATUSES, type PermissionKey, type RiskLevel } from '@growthplug-care/shared-types';
import { DAY_MS, LOW_ACKNOWLEDGEMENT_PERCENT, RECURRING_OVERDUE_LIMIT, REPEATED_REASSIGN_LIMIT, REVIEWER_BACKLOG_LIMIT, STUCK_APPROVAL_DAYS } from '../constants/insight.constants';
import { severityByCount } from '../helpers/signal-detection.helper';
import type { InsightCandidate } from '../interfaces/insight-candidate.interface';
import { groupBy, reference, startOfToday } from './generator.helpers';

interface StuckSource {
  key: string;
  label: string;
  permission: PermissionKey;
  link: string;
  /** What a person can do about it. */
  advice: string;
}

/**
 * Automated workflow recommendations. These look for bottlenecks: approvals waiting too long, people carrying too many
 * overdue items, the same items going overdue again and again, and policies nobody is acknowledging. They name no
 * individual; they suggest a concrete change.
 */
@Injectable()
export class WorkflowGenerator {
  private readonly logger = new Logger(WorkflowGenerator.name);

  constructor(private readonly prisma: PrismaService) {}

  async generate(organisationId: string): Promise<InsightCandidate[]> {
    const homes = new Map((await this.prisma.careHome.findMany({ where: { organisationId, deletedAt: null }, select: { id: true, name: true } })).map((home) => [home.id, home.name]));
    const parts = [this.stuckApprovals, this.ownerBacklog, this.recurringOverdue, this.repeatedReassignment, this.lowAcknowledgement];
    const results: InsightCandidate[] = [];
    for (const part of parts) {
      try {
        results.push(...(await part.call(this, organisationId, homes)));
      } catch (error) {
        this.logger.warn(`Workflow check ${part.name} failed: ${(error as Error).message}`);
      }
    }
    return results;
  }

  private async stuckApprovals(organisationId: string, homes: Map<string, string>): Promise<InsightCandidate[]> {
    const cutoff = new Date(startOfToday().getTime() - STUCK_APPROVAL_DAYS * DAY_MS);
    const [reviews, audits, actions] = await Promise.all([
      this.prisma.complianceReview.findMany({ where: { organisationId, approvalStatus: 'PENDING', createdAt: { lt: cutoff } }, select: { id: true, careHomeId: true, assignmentId: true } }),
      this.prisma.audit.findMany({ where: { organisationId, deletedAt: null, status: 'SUBMITTED', submittedAt: { lt: cutoff } }, select: { id: true, reference: true, careHomeId: true } }),
      this.prisma.correctiveAction.findMany({ where: { organisationId, deletedAt: null, status: 'SUBMITTED', submittedAt: { lt: cutoff } }, select: { id: true, reference: true, careHomeId: true } }),
    ]);
    const sources: Array<{ source: StuckSource; rows: Array<{ id: string; careHomeId: string; label: string; link: string }> }> = [
      { source: { key: 'compliance', label: 'compliance reviews', permission: 'compliance:view', link: '/compliance/approvals/', advice: 'Add a second approver for the home, or ask the approver to clear the queue this week.' }, rows: reviews.map((row) => ({ id: row.id, careHomeId: row.careHomeId, label: 'Review', link: `/compliance/detail/?id=${row.assignmentId}` })) },
      { source: { key: 'audits', label: 'audits', permission: 'audit:view', link: '/audits/', advice: 'Ask someone with approval rights to review the submitted audits, and add an approver if there is only one.' }, rows: audits.map((row) => ({ id: row.id, careHomeId: row.careHomeId, label: row.reference, link: `/audits/detail/?id=${row.id}` })) },
      { source: { key: 'actions', label: 'corrective actions', permission: 'correctiveAction:view', link: '/actions/?status=SUBMITTED', advice: 'Verify the submitted actions, or let the person who raised them know what is blocking verification.' }, rows: actions.map((row) => ({ id: row.id, careHomeId: row.careHomeId, label: row.reference, link: `/actions/detail/?id=${row.id}` })) },
    ];
    const candidates: InsightCandidate[] = [];
    for (const { source, rows } of sources) {
      for (const [careHomeId, group] of groupBy(rows, (row) => row.careHomeId)) {
        if (group.length < 2) continue;
        const severity: RiskLevel = group.length >= 6 ? 'HIGH' : 'MEDIUM';
        candidates.push({
          kind: 'WORKFLOW_RECOMMENDATION',
          sourceKey: `workflow:stuck-approvals:${source.key}:${careHomeId}`,
          careHomeId,
          title: `Submitted ${source.label} are waiting too long at ${homes.get(careHomeId) ?? 'this home'}`,
          summary: `${group.length} have been waiting more than ${STUCK_APPROVAL_DAYS} days for a decision.`,
          severity,
          score: group.length,
          recommendation: source.advice,
          evidence: { requiredPermission: source.permission, references: group.slice(0, 5).map((row) => reference(source.key, row.id, row.label, row.label, row.link)), figures: { waiting: group.length, days: STUCK_APPROVAL_DAYS } },
        });
      }
    }
    return candidates;
  }

  /** One person owning a large pile of overdue work. No name is stored in the insight. */
  private async ownerBacklog(organisationId: string, homes: Map<string, string>): Promise<InsightCandidate[]> {
    const today = startOfToday();
    const [assignments, actions, tasks] = await Promise.all([
      this.prisma.complianceAssignment.findMany({ where: { organisationId, deletedAt: null, ownerId: { not: null }, nextReviewDate: { lt: today }, status: { not: 'NOT_APPLICABLE' } }, select: { ownerId: true, careHomeId: true } }),
      this.prisma.correctiveAction.findMany({ where: { organisationId, deletedAt: null, ownerId: { not: null }, status: { in: WORKABLE_ACTION_STATUSES as never[] }, dueDate: { lt: today } }, select: { ownerId: true, careHomeId: true } }),
      this.prisma.task.findMany({ where: { organisationId, deletedAt: null, assigneeId: { not: null }, status: { in: ['OPEN', 'IN_PROGRESS'] }, dueDate: { lt: today } }, select: { assigneeId: true, careHomeId: true } }),
    ]);
    const items = [
      ...assignments.map((row) => ({ owner: row.ownerId as string, careHomeId: row.careHomeId as string | null })),
      ...actions.map((row) => ({ owner: row.ownerId as string, careHomeId: row.careHomeId as string | null })),
      ...tasks.map((row) => ({ owner: row.assigneeId as string, careHomeId: row.careHomeId as string | null })),
    ];
    const candidates: InsightCandidate[] = [];
    for (const [owner, group] of groupBy(items, (item) => item.owner)) {
      if (group.length < REVIEWER_BACKLOG_LIMIT) continue;
      const byHome = groupBy(group.filter((item) => item.careHomeId), (item) => item.careHomeId as string);
      const mainHome = [...byHome.entries()].sort((a, b) => b[1].length - a[1].length)[0]?.[0] ?? null;
      candidates.push({
        kind: 'WORKFLOW_RECOMMENDATION',
        sourceKey: `workflow:owner-backlog:${owner}`,
        careHomeId: mainHome,
        title: `One person is carrying ${group.length} overdue items${mainHome ? ` at ${homes.get(mainHome) ?? 'a home'}` : ''}`,
        summary: `Compliance reviews, actions and tasks owned by the same person are overdue. A large backlog usually means the work needs sharing, not chasing.`,
        severity: severityByCount(group.length, [REVIEWER_BACKLOG_LIMIT, REVIEWER_BACKLOG_LIMIT * 2, REVIEWER_BACKLOG_LIMIT * 4]) ?? 'MEDIUM',
        score: group.length,
        recommendation: 'Speak to the owner’s manager about moving some of this work to other people, and check the owner has time for the role.',
        evidence: { requiredPermission: 'dashboard:view', references: [reference('MyTasks', 'overdue', 'Overdue work', 'Overdue work', '/actions/?overdue=true')], figures: { overdueItems: group.length } },
      });
    }
    return candidates;
  }

  /** A home where many compliance reviews and actions are overdue together suggests the due-date rules or reminders need changing. */
  private async recurringOverdue(organisationId: string, homes: Map<string, string>): Promise<InsightCandidate[]> {
    const today = startOfToday();
    const [assignments, actions] = await Promise.all([
      this.prisma.complianceAssignment.groupBy({ by: ['careHomeId'], where: { organisationId, deletedAt: null, nextReviewDate: { lt: today }, status: { not: 'NOT_APPLICABLE' } }, _count: { _all: true } }),
      this.prisma.correctiveAction.groupBy({ by: ['careHomeId'], where: { organisationId, deletedAt: null, status: { in: WORKABLE_ACTION_STATUSES as never[] }, dueDate: { lt: today } }, _count: { _all: true } }),
    ]);
    const overdueActions = new Map(actions.map((row) => [row.careHomeId, row._count._all]));
    const candidates: InsightCandidate[] = [];
    for (const row of assignments) {
      const reviews = row._count._all;
      const actionCount = overdueActions.get(row.careHomeId) ?? 0;
      if (reviews < RECURRING_OVERDUE_LIMIT || actionCount < RECURRING_OVERDUE_LIMIT) continue;
      candidates.push({
        kind: 'WORKFLOW_RECOMMENDATION',
        sourceKey: `workflow:recurring-overdue:${row.careHomeId}`,
        careHomeId: row.careHomeId,
        title: `Work keeps going overdue at ${homes.get(row.careHomeId) ?? 'this home'}`,
        summary: `${reviews} compliance reviews and ${actionCount} actions are overdue at the same time.`,
        severity: reviews + actionCount >= RECURRING_OVERDUE_LIMIT * 4 ? 'HIGH' : 'MEDIUM',
        score: reviews + actionCount,
        recommendation: 'Look at the reminder timing and due-date rules for this home: send reminders earlier, spread due dates out, or add a second owner.',
        evidence: { requiredPermission: 'compliance:view', references: [reference('Compliance', row.careHomeId, 'Overdue reviews', 'Overdue reviews', '/compliance/?overdue=true')], figures: { overdueReviews: reviews, overdueActions: actionCount } },
      });
    }
    return candidates;
  }

  /** The same task handed from person to person several times in two months. */
  private async repeatedReassignment(organisationId: string, homes: Map<string, string>): Promise<InsightCandidate[]> {
    const since = new Date(startOfToday().getTime() - 60 * DAY_MS);
    const logs = await this.prisma.auditLog.findMany({ where: { organisationId, action: 'task.assigned', createdAt: { gte: since }, entityId: { not: null } }, select: { entityId: true, careHomeId: true }, take: 10000 });
    const candidates: InsightCandidate[] = [];
    const byHome = groupBy(logs.filter((log) => log.careHomeId), (log) => log.careHomeId as string);
    for (const [careHomeId, group] of byHome) {
      const perTask = groupBy(group, (log) => log.entityId as string);
      const churned = [...perTask.entries()].filter(([, entries]) => entries.length >= REPEATED_REASSIGN_LIMIT);
      if (churned.length < 2) continue;
      candidates.push({
        kind: 'WORKFLOW_RECOMMENDATION',
        sourceKey: `workflow:task-churn:${careHomeId}`,
        careHomeId,
        title: `Tasks keep being reassigned at ${homes.get(careHomeId) ?? 'this home'}`,
        summary: `${churned.length} tasks were handed to someone new ${REPEATED_REASSIGN_LIMIT} or more times in the last 60 days.`,
        severity: 'MEDIUM',
        score: churned.length,
        recommendation: 'Agree who owns each kind of task at the home so work is not passed around, and set default owners where possible.',
        evidence: { requiredPermission: 'dashboard:view', references: [reference('MyTasks', careHomeId, 'Tasks', 'Tasks', '/my-tasks/')], figures: { tasks: churned.length } },
      });
    }
    return candidates;
  }

  /** A published policy that most recipients have not acknowledged by now. Shown by reference, never by title. */
  private async lowAcknowledgement(organisationId: string): Promise<InsightCandidate[]> {
    const today = startOfToday();
    const rows = await this.prisma.documentAcknowledgement.findMany({
      where: { organisationId, status: { in: ['PENDING', 'ACKNOWLEDGED'] }, version: { status: 'PUBLISHED' } },
      select: { documentId: true, status: true, dueDate: true, version: { select: { document: { select: { reference: true, careHomeId: true } } } } },
      take: 20000,
    });
    const candidates: InsightCandidate[] = [];
    for (const [documentId, group] of groupBy(rows, (row) => row.documentId)) {
      if (group.length < 3) continue;
      const acknowledged = group.filter((row) => row.status === 'ACKNOWLEDGED').length;
      const percentDone = Math.round((acknowledged / group.length) * 100);
      const pastDue = group.some((row) => row.status === 'PENDING' && row.dueDate < today);
      if (!pastDue || percentDone >= LOW_ACKNOWLEDGEMENT_PERCENT) continue;
      const document = group[0].version.document;
      candidates.push({
        kind: 'WORKFLOW_RECOMMENDATION',
        sourceKey: `workflow:low-acknowledgement:${documentId}`,
        careHomeId: document.careHomeId,
        title: `Few people have acknowledged policy ${document.reference}`,
        summary: `Only ${percentDone}% of ${group.length} people have acknowledged it, and some are past their date.`,
        severity: percentDone < 30 ? 'HIGH' : 'MEDIUM',
        score: percentDone,
        recommendation: 'Send a reminder to those outstanding, check the audience is right, and consider a longer due period if people need time to read it.',
        evidence: { requiredPermission: 'document:view', references: [reference('Document', documentId, document.reference, document.reference, `/documents/detail/?id=${documentId}`)], figures: { acknowledgedPercent: percentDone, recipients: group.length } },
      });
    }
    return candidates;
  }
}
