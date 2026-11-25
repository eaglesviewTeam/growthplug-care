import { Injectable } from '@nestjs/common';
import { PrismaService } from '@growthplug-care/db';
import { WORKABLE_ACTION_STATUSES, type EscalationTrigger } from '@growthplug-care/shared-types';
import type { OverdueItem } from './interfaces/overdue-item.interface';

/** Finds the work that is past its due date, for each trigger a rule can name. Reads only; never changes a record. */
@Injectable()
export class EscalationCollectorService {
  constructor(private readonly prisma: PrismaService) {}

  /** Items for one organisation whose due date is before `cutoff` (already moved back by the rule's days). */
  collect(trigger: EscalationTrigger, organisationId: string, cutoff: Date): Promise<OverdueItem[]> {
    switch (trigger) {
      case 'OVERDUE_ACTION': return this.actions(organisationId, cutoff);
      case 'OVERDUE_AUDIT': return this.audits(organisationId, cutoff);
      case 'OVERDUE_COMPLIANCE_REVIEW': return this.complianceReviews(organisationId, cutoff);
      case 'OVERDUE_TASK': return this.tasks(organisationId, cutoff);
      case 'UNACKNOWLEDGED_POLICY': return this.policies(organisationId, cutoff);
      case 'TRAINING_EXPIRED': return this.training(organisationId, cutoff);
      case 'RISK_REVIEW_OVERDUE': return this.risks(organisationId, cutoff);
      case 'COMPLAINT_OVERDUE': return this.complaints(organisationId, cutoff);
    }
  }

  private async actions(organisationId: string, cutoff: Date): Promise<OverdueItem[]> {
    const rows = await this.prisma.correctiveAction.findMany({ where: { organisationId, status: { in: WORKABLE_ACTION_STATUSES as never[] }, dueDate: { lt: cutoff } }, select: { id: true, careHomeId: true, dueDate: true, reference: true } });
    return rows.map((row) => ({ organisationId, careHomeId: row.careHomeId, entityId: row.id, dueDate: row.dueDate, link: `/actions/detail/?id=${row.id}`, reference: row.reference }));
  }

  private async audits(organisationId: string, cutoff: Date): Promise<OverdueItem[]> {
    const rows = await this.prisma.audit.findMany({ where: { organisationId, status: { in: ['SCHEDULED', 'IN_PROGRESS', 'RETURNED'] }, dueDate: { lt: cutoff } }, select: { id: true, careHomeId: true, dueDate: true, reference: true } });
    return rows.map((row) => ({ organisationId, careHomeId: row.careHomeId, entityId: row.id, dueDate: row.dueDate, link: `/audits/detail/?id=${row.id}`, reference: row.reference }));
  }

  private async complianceReviews(organisationId: string, cutoff: Date): Promise<OverdueItem[]> {
    const rows = await this.prisma.complianceAssignment.findMany({
      where: { organisationId, status: { not: 'NOT_APPLICABLE' }, nextReviewDate: { lt: cutoff }, requirement: { isActive: true, deletedAt: null } },
      select: { id: true, careHomeId: true, nextReviewDate: true, requirement: { select: { reference: true } } },
    });
    return rows.flatMap((row) => (row.nextReviewDate ? [{ organisationId, careHomeId: row.careHomeId, entityId: row.id, dueDate: row.nextReviewDate, link: `/compliance/detail/?id=${row.id}`, reference: row.requirement.reference }] : []));
  }

  private async tasks(organisationId: string, cutoff: Date): Promise<OverdueItem[]> {
    const rows = await this.prisma.task.findMany({ where: { organisationId, status: { in: ['OPEN', 'IN_PROGRESS'] }, dueDate: { lt: cutoff } }, select: { id: true, careHomeId: true, dueDate: true, reference: true } });
    return rows.flatMap((row) => (row.dueDate ? [{ organisationId, careHomeId: row.careHomeId, entityId: row.id, dueDate: row.dueDate, link: '/my-tasks/', reference: row.reference }] : []));
  }

  private async policies(organisationId: string, cutoff: Date): Promise<OverdueItem[]> {
    const rows = await this.prisma.documentAcknowledgement.findMany({ where: { organisationId, status: 'PENDING', dueDate: { lt: cutoff } }, select: { id: true, careHomeId: true, dueDate: true, documentId: true } });
    return rows.map((row) => ({ organisationId, careHomeId: row.careHomeId, entityId: row.id, dueDate: row.dueDate, link: `/documents/detail/?id=${row.documentId}`, reference: null }));
  }

  /** Only the latest completion of a mandatory course counts, so renewed training does not escalate. */
  private async training(organisationId: string, cutoff: Date): Promise<OverdueItem[]> {
    const rows = await this.prisma.trainingRecord.findMany({
      where: { organisationId, expiresAt: { lt: cutoff }, course: { isActive: true, isMandatory: true, deletedAt: null }, user: { employmentStatus: { not: 'LEFT' }, accountStatus: { not: 'DEACTIVATED' } } },
      select: { id: true, userId: true, courseId: true, completedAt: true, expiresAt: true },
    });
    if (!rows.length) return [];
    const newest = await this.prisma.trainingRecord.groupBy({ by: ['userId', 'courseId'], where: { organisationId, userId: { in: [...new Set(rows.map((row) => row.userId))] } }, _max: { completedAt: true } });
    const latest = new Map(newest.map((entry) => [`${entry.userId}:${entry.courseId}`, entry._max.completedAt?.getTime() ?? 0]));
    const stale = rows.filter((row) => row.expiresAt && latest.get(`${row.userId}:${row.courseId}`) === row.completedAt.getTime());
    const homes = await this.homesOf(stale.map((row) => row.userId));
    return stale.flatMap((row) => (row.expiresAt ? [{ organisationId, careHomeId: homes.get(row.userId) ?? null, entityId: row.id, dueDate: row.expiresAt, link: '/workforce/', reference: null }] : []));
  }

  private async risks(organisationId: string, cutoff: Date): Promise<OverdueItem[]> {
    const rows = await this.prisma.risk.findMany({ where: { organisationId, status: { in: ['OPEN', 'MITIGATING', 'ACCEPTED'] }, reviewDate: { lt: cutoff } }, select: { id: true, careHomeId: true, reviewDate: true, reference: true } });
    return rows.map((row) => ({ organisationId, careHomeId: row.careHomeId, entityId: row.id, dueDate: row.reviewDate, link: `/risks/detail/?id=${row.id}`, reference: row.reference }));
  }

  private async complaints(organisationId: string, cutoff: Date): Promise<OverdueItem[]> {
    const rows = await this.prisma.complaint.findMany({ where: { organisationId, status: { notIn: ['RESOLVED', 'CLOSED'] }, responseSentAt: null, responseDeadline: { lt: cutoff } }, select: { id: true, careHomeId: true, responseDeadline: true, reference: true } });
    return rows.map((row) => ({ organisationId, careHomeId: row.careHomeId, entityId: row.id, dueDate: row.responseDeadline, link: `/complaints/detail/?id=${row.id}`, reference: row.reference }));
  }

  /** A person's home, taken from their care-home assignment; people with only wider access have none. */
  private async homesOf(userIds: string[]): Promise<Map<string, string>> {
    if (!userIds.length) return new Map();
    const rows = await this.prisma.userRoleAssignment.findMany({ where: { userId: { in: [...new Set(userIds)] }, scopeType: 'CARE_HOME', careHomeId: { not: null } }, select: { userId: true, careHomeId: true } });
    const homes = new Map<string, string>();
    for (const row of rows) if (row.careHomeId && !homes.has(row.userId)) homes.set(row.userId, row.careHomeId);
    return homes;
  }
}
