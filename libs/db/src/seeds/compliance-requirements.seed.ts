import type { PrismaClient } from '../generated-client';
import { DEMO_HOMES, DEMO_REQUIREMENTS } from './demo-data.constants';

const DAY = 86_400_000;
const daysFromNow = (days: number) => new Date(new Date().setUTCHours(0, 0, 0, 0) + days * DAY);
const year = () => new Date().getUTCFullYear();

export interface RequirementSeedContext {
  organisationId: string;
  categories: Map<string, string>;
  homes: Map<string, string>;
  users: Map<string, string>;
}

/**
 * One demo requirement across every home: the requirement, an assignment per home, a first approved review where the
 * home has been assessed, and a review task. Returns the created id so callers can link it to the CQC catalogue.
 */
export async function seedComplianceRequirement(
  prisma: PrismaClient,
  context: RequirementSeedContext,
  requirement: (typeof DEMO_REQUIREMENTS)[number],
  reference: number,
  firstTaskNumber: number,
): Promise<{ id: string; taskNumber: number }> {
  const { organisationId, categories, homes, users } = context;
  const referenceText = `COMP-${year()}-${String(reference).padStart(4, '0')}`;
  const created = await prisma.complianceRequirement.create({
    data: {
      organisationId,
      reference: referenceText,
      title: requirement.title,
      categoryId: categories.get(requirement.category),
      description: requirement.description,
      source: requirement.source,
      sourceReference: requirement.sourceReference,
      applicability: 'ORGANISATION',
      frequency: requirement.frequency,
      effectiveDate: daysFromNow(-120),
      evidenceRequired: requirement.evidenceRequired,
      riskLevel: requirement.riskLevel,
      cqcDomains: requirement.cqcDomains,
      ownerId: users.get('compliance'),
    },
  });
  let taskNumber = firstTaskNumber;
  for (const [index, home] of DEMO_HOMES.entries()) {
    const outcome = requirement.outcomes[index];
    const ownerId = users.get(home.managerKey ?? 'compliance');
    const homeId = homes.get(home.code);
    const assignment = await prisma.complianceAssignment.create({
      data: {
        organisationId,
        requirementId: created.id,
        careHomeId: homeId,
        ownerId,
        status: outcome.status,
        lastReviewedAt: outcome.status === 'NOT_ASSESSED' ? null : daysFromNow(-20),
        nextReviewDate: daysFromNow(outcome.dueInDays),
      },
    });
    if (outcome.status !== 'NOT_ASSESSED') {
      await prisma.complianceReview.create({
        data: {
          organisationId,
          assignmentId: assignment.id,
          requirementId: created.id,
          careHomeId: homeId,
          reviewDate: daysFromNow(-20),
          reviewPeriod: 'Previous cycle',
          reviewerId: ownerId,
          previousStatus: 'NOT_ASSESSED',
          newStatus: outcome.status,
          comments: outcome.comment ?? 'Reviewed on site; records checked.',
          approvalStatus: 'APPROVED',
          approvedById: users.get('compliance'),
          approvedAt: daysFromNow(-19),
        },
      });
    }
    taskNumber++;
    await prisma.task.create({
      data: {
        organisationId,
        careHomeId: homeId,
        reference: `TASK-${year()}-${String(taskNumber).padStart(4, '0')}`,
        type: 'COMPLIANCE_REVIEW',
        title: `Review: ${requirement.title}`,
        description: `Compliance requirement ${referenceText}`,
        assigneeId: ownerId,
        dueDate: daysFromNow(outcome.dueInDays),
        sourceType: 'ComplianceAssignment',
        sourceId: assignment.id,
      },
    });
  }
  return { id: created.id, taskNumber };
}
