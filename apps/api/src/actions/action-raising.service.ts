import { Injectable } from '@nestjs/common';
import { PrismaService } from '@growthplug-care/db';
import type { RequestUser } from '@growthplug-care/shared-types';
import { ActionSourcesService } from './action-sources.service';
import { ActionsService } from './actions.service';

/** The "a finding is created, so an action is generated" step, run when the finding is confirmed. */
@Injectable()
export class ActionRaisingService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly actions: ActionsService,
    private readonly sources: ActionSourcesService,
  ) {}

  /** One action per finding of an approved audit, unless someone already raised one. Returns how many were created. */
  async raiseForApprovedAudit(user: RequestUser, auditId: string): Promise<number> {
    const audit = await this.prisma.audit.findFirst({ where: { id: auditId, organisationId: user.organisationId }, select: { reference: true, title: true, careHome: { select: { homeManagerId: true } }, findings: true } });
    if (!audit?.findings.length) return 0;
    const existing = await this.prisma.correctiveAction.findMany({ where: { organisationId: user.organisationId, sourceType: 'AUDIT_FINDING', sourceId: { in: audit.findings.map((finding) => finding.id) } }, select: { sourceId: true } });
    const covered = new Set(existing.map((action) => action.sourceId));
    let created = 0;
    for (const finding of audit.findings.filter((entry) => !covered.has(entry.id))) {
      const source = this.sources.describeFinding(finding, audit, audit.careHome.homeManagerId);
      await this.actions.insert(user, {
        careHomeId: source.careHomeId,
        title: source.defaultTitle,
        description: source.description,
        sourceType: source.sourceType,
        sourceId: source.sourceId,
        sourceReference: source.sourceReference,
        sourceTitle: source.sourceTitle,
        priority: source.priority as never,
        riskLevel: source.priority as never,
        managerId: source.managerId,
        dueDate: this.sources.dueDateFor(source.priority),
      });
      created++;
    }
    return created;
  }

  /** A non-compliant or partly compliant review that was approved needs an action to put it right. */
  async raiseForApprovedReview(user: RequestUser, reviewId: string): Promise<string | null> {
    const review = await this.prisma.complianceReview.findFirst({
      where: { id: reviewId, organisationId: user.organisationId },
      include: { assignment: { include: { requirement: { select: { title: true, reference: true, sourceReference: true, regulations: { select: { reference: true } } } } } } },
    });
    if (!review || !['NON_COMPLIANT', 'PARTIALLY_COMPLIANT'].includes(review.newStatus)) return null;
    const existing = await this.prisma.correctiveAction.count({ where: { organisationId: user.organisationId, sourceType: 'COMPLIANCE_REVIEW', sourceId: review.id } });
    if (existing) return null;
    const home = await this.prisma.careHome.findFirst({ where: { id: review.careHomeId }, select: { homeManagerId: true } });
    const evidenceCount = await this.prisma.evidence.count({ where: { organisationId: user.organisationId, linkedEntityType: 'ComplianceReview', linkedEntityId: review.id } });
    const source = this.sources.describeReview({ ...review, evidenceCount }, review.assignment.requirement, home?.homeManagerId ?? null);
    const row = await this.actions.insert(user, {
      careHomeId: source.careHomeId,
      title: source.defaultTitle,
      description: source.description,
      sourceType: source.sourceType,
      sourceId: source.sourceId,
      sourceReference: source.sourceReference,
      sourceTitle: source.sourceTitle,
      priority: source.priority as never,
      riskLevel: source.priority as never,
      managerId: source.managerId,
      dueDate: this.sources.dueDateFor(source.priority),
    });
    await this.prisma.complianceReview.update({ where: { id: review.id }, data: { correctiveActionRef: row.reference } });
    return row.reference;
  }
}
