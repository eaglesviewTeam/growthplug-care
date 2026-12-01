import { BadRequestException, ConflictException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '@growthplug-care/db';
import { nextReviewDate, startOfUtcDay } from '@growthplug-care/shared-utils';
import { hasPermission, type ComplianceReviewView, type Paginated, type RequestUser } from '@growthplug-care/shared-types';
import { AccessService } from '../access/access.service';
import { ActionRaisingService } from '../actions/action-raising.service';
import { ActivityService } from '../activity/activity.service';
import { AuditService } from '../audit/audit.service';
import { Pagination } from '../common/dto/pagination.dto';
import { CreatorHelper } from '../common/helpers/creator.helper';
import { scopeToOrganisation } from '../common/helpers/organisation-scope.helper';
import { NotificationsService } from '../notifications/notifications.service';
import { TasksService } from '../tasks/tasks.service';
import {
  COMMENT_REQUIRED_STATUSES,
  COMPLIANCE_ASSIGNMENT_ENTITY,
  COMPLIANCE_REVIEW_ENTITY,
  RETURNED_REVIEW_DUE_DAYS,
} from './constants/compliance.constants';
import { DecideReviewDto, ReviewQueueQueryDto, SubmitReviewDto } from './dto/compliance.dto';
import { toReviewView } from './helpers/compliance.mapper';

/**
 * Review → approval workflow. Every assessment is a new row; the assignment's
 * status only changes when a different person approves it.
 */
@Injectable()
export class ComplianceReviewsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly access: AccessService,
    private readonly audit: AuditService,
    private readonly tasks: TasksService,
    private readonly notifications: NotificationsService,
    private readonly activity: ActivityService,
    private readonly actionRaising: ActionRaisingService,
  ) {}

  async submit(user: RequestUser, assignmentId: string, dto: SubmitReviewDto): Promise<ComplianceReviewView> {
    const assignment = await this.prisma.complianceAssignment.findFirst({
      where: scopeToOrganisation(user.organisationId, { id: assignmentId }),
      include: { requirement: true, careHome: { select: { name: true } } },
    });
    if (!assignment) throw new NotFoundException('Compliance record not found.');
    this.access.assertHome(user, 'compliance:submit', assignment.careHomeId);
    const isOwner = assignment.ownerId === user.id;
    if (!isOwner && !hasPermission(user.access, 'compliance:edit', assignment.careHomeId)) {
      throw new ForbiddenException('Only the responsible person can submit this review.');
    }
    if (await this.prisma.complianceReview.findFirst({ where: { assignmentId, approvalStatus: 'PENDING' } })) {
      throw new ConflictException('A review is already waiting for approval.');
    }
    if (COMMENT_REQUIRED_STATUSES.includes(dto.newStatus) && !dto.comments?.trim()) {
      throw new BadRequestException('Add a comment explaining this result.');
    }
    const reviewDate = dto.reviewDate ? new Date(dto.reviewDate) : new Date();
    if (reviewDate > new Date()) throw new BadRequestException('A review cannot be dated in the future.');
    // Only people who can edit the requirement may choose the next review date; for anyone else it follows the frequency.
    if (dto.nextReviewDate && !hasPermission(user.access, 'compliance:edit', assignment.careHomeId)) {
      throw new ForbiddenException('Only someone who can edit this requirement can set the next review date.');
    }
    const proposedNextReview = dto.nextReviewDate ? new Date(dto.nextReviewDate) : null;
    if (proposedNextReview && proposedNextReview <= startOfUtcDay()) throw new BadRequestException('The next review date must be in the future.');
    const evidenceIds = [...new Set(dto.evidenceIds ?? [])];
    await this.assertEvidence(user, assignmentId, assignment.requirement.evidenceRequired, dto.newStatus, evidenceIds);

    const review = await this.prisma.$transaction(async (tx) => {
      const created = await tx.complianceReview.create({
        data: {
          organisationId: user.organisationId,
          assignmentId,
          requirementId: assignment.requirementId,
          careHomeId: assignment.careHomeId,
          reviewDate,
          reviewPeriod: dto.reviewPeriod,
          reviewerId: user.id,
          previousStatus: assignment.status,
          newStatus: dto.newStatus as never,
          comments: dto.comments?.trim(),
          riskAssessment: dto.riskAssessment as never,
          outcome: dto.outcome,
          identifiedIssues: dto.identifiedIssues?.trim() || undefined,
          recommendedActions: dto.recommendedActions?.trim() || undefined,
          nextReviewDate: proposedNextReview,
        },
      });
      // The register keeps showing the last approved status until someone approves this review, so an unapproved
      // submission never changes the organisation's compliance position.
      if (evidenceIds.length) {
        await tx.evidence.updateMany({
          where: { id: { in: evidenceIds }, organisationId: user.organisationId },
          data: { linkedEntityType: COMPLIANCE_REVIEW_ENTITY, linkedEntityId: created.id },
        });
      }
      return created;
    });
    await this.tasks.completeForSource(COMPLIANCE_ASSIGNMENT_ENTITY, assignmentId, 'COMPLIANCE_REVIEW');

    const approvers = (await this.access.usersWithPermission(user.organisationId, 'compliance:approve', assignment.careHomeId)).filter((id) => id !== user.id);
    await this.notifications.notify(user.organisationId, approvers, {
      type: 'compliance.approval.requested',
      title: 'A compliance review needs your approval',
      body: `${assignment.requirement.title} – ${assignment.careHome.name}`,
      link: `/compliance/detail/?id=${assignmentId}`,
    });
    await this.activity.add(user, user.organisationId, COMPLIANCE_ASSIGNMENT_ENTITY, assignmentId, `Review submitted as ${dto.newStatus.replace(/_/g, ' ').toLowerCase()}`, 'STATUS_CHANGE');
    await this.audit.record(user, { action: 'compliance.review.submitted', entityType: 'ComplianceReview', entityId: review.id, careHomeId: assignment.careHomeId, metadata: { outcome: dto.newStatus } });
    return toReviewView(review, new Map([[user.id, user.name]]), new Map([[review.id, evidenceIds.length]]));
  }

  async approve(user: RequestUser, reviewId: string, dto: DecideReviewDto): Promise<ComplianceReviewView> {
    const { review, assignment } = await this.requirePending(user, reviewId);
    const next = review.nextReviewDate && review.nextReviewDate > startOfUtcDay() ? review.nextReviewDate : nextReviewDate(startOfUtcDay(), assignment.requirement.frequency);

    const updated = await this.prisma.$transaction(async (tx) => {
      await tx.complianceAssignment.update({
        where: { id: assignment.id },
        data: { status: review.newStatus, lastReviewedAt: review.reviewDate, nextReviewDate: next, updatedBy: CreatorHelper.resolve(user) },
      });
      return tx.complianceReview.update({
        where: { id: reviewId },
        data: { approvalStatus: 'APPROVED', approvedById: user.id, approvedAt: new Date(), approvalComments: dto.comments?.trim() },
      });
    });
    if (next && assignment.ownerId) {
      await this.tasks.createRecord(user.organisationId, {
        type: 'COMPLIANCE_REVIEW',
        title: `Review: ${assignment.requirement.title}`,
        description: `Compliance requirement ${assignment.requirement.reference}`,
        careHomeId: assignment.careHomeId,
        assigneeId: assignment.ownerId,
        dueDate: next,
        sourceType: COMPLIANCE_ASSIGNMENT_ENTITY,
        sourceId: assignment.id,
      });
    }
    // A review that found a gap is confirmed now, so an action is raised to put it right.
    await this.actionRaising.raiseForApprovedReview(user, reviewId);
    await this.notifications.notify(user.organisationId, [review.reviewerId], {
      type: 'compliance.review.approved',
      title: 'Your compliance review was approved',
      body: assignment.requirement.title,
      link: `/compliance/detail/?id=${assignment.id}`,
    });
    await this.activity.add(user, user.organisationId, COMPLIANCE_ASSIGNMENT_ENTITY, assignment.id, 'Review approved', 'STATUS_CHANGE');
    await this.audit.record(user, { action: 'compliance.review.approved', entityType: 'ComplianceReview', entityId: reviewId, careHomeId: assignment.careHomeId });
    return this.single(updated);
  }

  async returnReview(user: RequestUser, reviewId: string, dto: DecideReviewDto): Promise<ComplianceReviewView> {
    if (!dto.comments?.trim()) throw new BadRequestException('Explain what needs to change.');
    const { review, assignment } = await this.requirePending(user, reviewId);
    const updated = await this.prisma.$transaction(async (tx) => {
      // The assignment's status was never changed by the submission, so there is nothing to put back.
      return tx.complianceReview.update({
        where: { id: reviewId },
        data: { approvalStatus: 'RETURNED', approvedById: user.id, approvedAt: new Date(), approvalComments: dto.comments.trim() },
      });
    });
    const due = startOfUtcDay();
    due.setUTCDate(due.getUTCDate() + RETURNED_REVIEW_DUE_DAYS);
    await this.tasks.createRecord(user.organisationId, {
      type: 'COMPLIANCE_REVIEW',
      title: `Review returned: ${assignment.requirement.title}`,
      description: dto.comments.trim(),
      careHomeId: assignment.careHomeId,
      assigneeId: review.reviewerId,
      dueDate: due,
      sourceType: COMPLIANCE_ASSIGNMENT_ENTITY,
      sourceId: assignment.id,
    });
    await this.notifications.notify(user.organisationId, [review.reviewerId], {
      type: 'compliance.review.returned',
      title: 'Your compliance review was returned',
      body: assignment.requirement.title,
      link: `/compliance/detail/?id=${assignment.id}`,
    });
    await this.activity.add(user, user.organisationId, COMPLIANCE_ASSIGNMENT_ENTITY, assignment.id, `Review returned: ${dto.comments.trim()}`, 'STATUS_CHANGE');
    await this.audit.record(user, { action: 'compliance.review.returned', entityType: 'ComplianceReview', entityId: reviewId, careHomeId: assignment.careHomeId });
    return this.single(updated);
  }

  /** Reviews waiting for, or decided by, someone who can approve in the user's homes. */
  async queue(user: RequestUser, query: ReviewQueueQueryDto): Promise<Paginated<ComplianceReviewView>> {
    const where = {
      ...scopeToOrganisation(user.organisationId),
      ...this.access.homeFilter(user, 'compliance:approve', 'careHomeId'),
      approvalStatus: (query.approvalStatus ?? 'PENDING') as never,
    };
    const [rows, total] = await Promise.all([
      this.prisma.complianceReview.findMany({ where, orderBy: { createdAt: 'desc' }, skip: query.skip, take: query.limit }),
      this.prisma.complianceReview.count({ where }),
    ]);
    const names = await this.names(rows.flatMap((row) => [row.reviewerId, row.approvedById]));
    const requirements = await this.prisma.complianceRequirement.findMany({
      where: { id: { in: rows.map((row) => row.requirementId) } },
      select: { id: true, title: true, cqcDomains: true, qualityStatements: { select: { id: true }, take: 1 }, kloes: { select: { id: true }, take: 1 } },
    });
    const homes = await this.prisma.careHome.findMany({ where: { id: { in: rows.map((row) => row.careHomeId) } }, select: { id: true, name: true } });
    const data = rows.map((row) => ({
      ...toReviewView(row, names, new Map()),
      requirementTitle: requirements.find((entry) => entry.id === row.requirementId)?.title,
      careHomeName: homes.find((entry) => entry.id === row.careHomeId)?.name,
      ...this.queueContext(requirements.find((entry) => entry.id === row.requirementId)),
    }));
    return Pagination.of(data, total, query) as unknown as Paginated<ComplianceReviewView>;
  }

  /** What the approvals queue shows beside a register review: where it came from and its CQC context, where it has any. */
  private queueContext(requirement: { cqcDomains: string[]; qualityStatements: unknown[]; kloes: unknown[] } | undefined) {
    const statements = !!requirement?.qualityStatements.length;
    const kloes = !!requirement?.kloes.length;
    return {
      source: 'COMPLIANCE_REGISTER' as const,
      framework: statements && kloes ? ('BOTH' as const) : statements ? ('QUALITY_STATEMENTS' as const) : kloes ? ('KLOES' as const) : null,
      cqcDomains: (requirement?.cqcDomains ?? []) as never,
      ratingSubmitted: null,
    };
  }

  private async requirePending(user: RequestUser, reviewId: string) {
    const review = await this.prisma.complianceReview.findFirst({ where: scopeToOrganisation(user.organisationId, { id: reviewId }) });
    if (!review) throw new NotFoundException('Review not found.');
    this.access.assertHome(user, 'compliance:approve', review.careHomeId);
    if (review.approvalStatus !== 'PENDING') throw new ConflictException('This review has already been decided.');
    if (review.reviewerId === user.id) throw new ForbiddenException('A review must be approved by someone other than the person who submitted it.');
    const assignment = await this.prisma.complianceAssignment.findFirstOrThrow({ where: { id: review.assignmentId }, include: { requirement: true } });
    return { review, assignment };
  }

  /** A compliant result needs evidence when the requirement asks for it; uploads must belong to this record. */
  private async assertEvidence(user: RequestUser, assignmentId: string, evidenceRequired: string | null, newStatus: string, evidenceIds: string[]) {
    if (newStatus === 'COMPLIANT' && evidenceRequired?.trim() && !evidenceIds.length) {
      throw new BadRequestException('Attach the evidence this requirement asks for before marking it compliant.');
    }
    if (!evidenceIds.length) return;
    const found = await this.prisma.evidence.count({
      where: {
        id: { in: evidenceIds },
        organisationId: user.organisationId,
        OR: [{ linkedEntityType: COMPLIANCE_ASSIGNMENT_ENTITY, linkedEntityId: assignmentId }],
      },
    });
    if (found !== evidenceIds.length) throw new BadRequestException('One of the attached files does not belong to this requirement.');
  }

  private async single(row: any): Promise<ComplianceReviewView> {
    return toReviewView(row, await this.names([row.reviewerId, row.approvedById]), new Map());
  }

  private async names(ids: Array<string | null>): Promise<Map<string, string>> {
    const unique = [...new Set(ids.filter((id): id is string => !!id))];
    const users = await this.prisma.user.findMany({ where: { id: { in: unique } }, select: { id: true, displayName: true } });
    return new Map(users.map((entry) => [entry.id, entry.displayName]));
  }
}
