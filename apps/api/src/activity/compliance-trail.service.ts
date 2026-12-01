import { Injectable } from '@nestjs/common';
import { PrismaService } from '@growthplug-care/db';
import type { RequestUser } from '@growthplug-care/shared-types';
import { ActivityService } from './activity.service';

const ASSIGNMENT_ENTITY = 'ComplianceAssignment';

/**
 * Writes to a compliance requirement's audit trail. The trail belongs to each home's record of the requirement (its
 * assignment), so a change to the requirement itself is written to every home that has it.
 */
@Injectable()
export class ComplianceTrailService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly activity: ActivityService,
  ) {}

  async forAssignment(user: RequestUser, assignmentId: string, body: string): Promise<void> {
    await this.activity.add(user, user.organisationId, ASSIGNMENT_ENTITY, assignmentId, body, 'SYSTEM');
  }

  async forRequirement(user: RequestUser, requirementId: string, body: string): Promise<void> {
    const assignments = await this.prisma.complianceAssignment.findMany({ where: { requirementId, organisationId: user.organisationId }, select: { id: true } });
    await Promise.all(assignments.map((assignment) => this.forAssignment(user, assignment.id, body)));
  }

  async forReview(user: RequestUser, reviewId: string, body: string): Promise<void> {
    const review = await this.prisma.complianceReview.findFirst({ where: { id: reviewId, organisationId: user.organisationId }, select: { assignmentId: true } });
    if (review) await this.forAssignment(user, review.assignmentId, body);
  }

  /** Evidence attached to a home's requirement, or to one of its reviews, shows in that requirement's trail. */
  async forEvidence(user: RequestUser, entityType: string | null | undefined, entityId: string | null | undefined, body: string): Promise<void> {
    if (!entityId) return;
    if (entityType === ASSIGNMENT_ENTITY) await this.forAssignment(user, entityId, body);
    else if (entityType === 'ComplianceReview') await this.forReview(user, entityId, body);
  }
}
