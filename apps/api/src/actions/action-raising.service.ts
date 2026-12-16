import { Injectable } from '@nestjs/common';
import { PrismaService } from '@growthplug-care/db';
import type { RequestUser, RiskLevel } from '@growthplug-care/shared-types';
import { ACTION_TITLE_LENGTH, INSPECTION_RATING_PRIORITY } from './constants/action.constants';
import type { ComplaintInvestigationInput, InspectionItemActionInput } from './interfaces/action-source.interface';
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
        dueDate: await this.sources.dueDateFor(user.organisationId, source.priority),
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
      dueDate: await this.sources.dueDateFor(user.organisationId, source.priority),
    });
    await this.prisma.complianceReview.update({ where: { id: review.id }, data: { correctiveActionRef: row.reference } });
    return row.reference;
  }

  /**
   * An improvement action for one inspection item: raised automatically when an inspection is approved with an item at
   * Requires improvement or Inadequate, and on request for a Good item, to help move it to Outstanding. One per item.
   */
  async raiseForInspectionItem(user: RequestUser, input: InspectionItemActionInput): Promise<{ id: string; reference: string; status: string } | null> {
    const existing = await this.prisma.correctiveAction.findFirst({ where: { organisationId: user.organisationId, sourceType: 'CQC_ASSESSMENT', sourceId: input.itemId, deletedAt: null }, select: { id: true, reference: true, status: true } });
    if (existing) return null;
    const home = await this.prisma.careHome.findFirst({ where: { id: input.careHomeId, organisationId: user.organisationId }, select: { homeManagerId: true } });
    const priority: RiskLevel = INSPECTION_RATING_PRIORITY[input.rating] ?? 'MEDIUM';
    const ratingLabel = input.rating.replace(/_/g, ' ').toLowerCase();
    const row = await this.actions.insert(user, {
      careHomeId: input.careHomeId,
      title: input.title?.trim() || (input.rating === 'GOOD' ? `Move ${input.itemReference} from Good to Outstanding` : `Improve ${input.itemReference}: ${input.itemTitle}`.slice(0, ACTION_TITLE_LENGTH)),
      description: `${input.inspectionName} rated ${input.itemReference} ${input.itemTitle} as ${ratingLabel}${input.score !== null ? ` (${input.score}% of points)` : ''}.`,
      sourceType: 'CQC_ASSESSMENT',
      sourceId: input.itemId,
      sourceReference: input.inspectionReference,
      sourceTitle: `${input.itemReference} ${input.itemTitle}`.slice(0, ACTION_TITLE_LENGTH),
      priority: priority as never,
      riskLevel: priority as never,
      managerId: home?.homeManagerId ?? null,
      dueDate: await this.sources.dueDateFor(user.organisationId, priority),
    });
    return { id: row.id, reference: row.reference, status: row.status };
  }

  /** Recording a complaint is not investigating it: when an investigation is needed, an action is raised to do it. One per complaint. */
  async raiseForComplaintInvestigation(user: RequestUser, input: ComplaintInvestigationInput): Promise<string | null> {
    const existing = await this.prisma.correctiveAction.count({ where: { organisationId: user.organisationId, sourceType: 'COMPLAINT', sourceId: input.complaintId, deletedAt: null } });
    if (existing) return null;
    const home = await this.prisma.careHome.findFirst({ where: { id: input.careHomeId, organisationId: user.organisationId }, select: { homeManagerId: true } });
    const priority: RiskLevel = input.severity ?? 'MEDIUM';
    const row = await this.actions.insert(user, {
      careHomeId: input.careHomeId,
      title: `Investigate complaint ${input.reference}`,
      description: `The ${input.category.toLowerCase()} complaint ${input.reference} was marked as needing an investigation.`,
      sourceType: 'COMPLAINT',
      sourceId: input.complaintId,
      sourceReference: input.reference,
      sourceTitle: `${input.category} complaint`,
      priority: priority as never,
      riskLevel: priority as never,
      ownerId: input.ownerId ?? undefined,
      managerId: home?.homeManagerId ?? null,
      dueDate: await this.sources.dueDateFor(user.organisationId, priority),
    });
    return row.reference;
  }
}
