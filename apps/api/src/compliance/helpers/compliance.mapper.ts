import type { ComplianceRegisterRow, ComplianceRequirementSummary, ComplianceReviewView, LinkedActionView } from '@growthplug-care/shared-types';

export const REGISTER_INCLUDE = {
  requirement: { include: { category: { select: { name: true } } } },
  careHome: { select: { id: true, name: true } },
  owner: { select: { id: true, displayName: true } },
  reviews: { where: { approvalStatus: 'PENDING' as const }, select: { id: true } },
} as const;

export function isOverdue(nextReviewDate: Date | null, status: string, today: Date): boolean {
  return !!nextReviewDate && nextReviewDate < today && status !== 'NOT_APPLICABLE';
}

export function toRegisterRow(row: any, today: Date): ComplianceRegisterRow {
  return {
    assignmentId: row.id,
    requirementId: row.requirementId,
    reference: row.requirement.reference,
    title: row.requirement.title,
    categoryName: row.requirement.category.name,
    careHomeId: row.careHomeId,
    careHomeName: row.careHome.name,
    ownerName: row.owner?.displayName ?? null,
    riskLevel: row.requirement.riskLevel,
    frequency: row.requirement.frequency,
    status: row.status,
    lastReviewedAt: row.lastReviewedAt?.toISOString() ?? null,
    nextReviewDate: row.nextReviewDate?.toISOString() ?? null,
    isOverdue: isOverdue(row.nextReviewDate, row.status, today),
    pendingApproval: (row.reviews?.length ?? 0) > 0,
  };
}

export function toRequirementSummary(requirement: any): ComplianceRequirementSummary {
  return {
    id: requirement.id,
    reference: requirement.reference,
    title: requirement.title,
    requirementReference: requirement.requirementReference,
    description: requirement.description,
    categoryName: requirement.category.name,
    source: requirement.source,
    sourceReference: requirement.sourceReference,
    evidenceRequired: requirement.evidenceRequired,
    frequency: requirement.frequency,
    riskLevel: requirement.riskLevel,
    notes: requirement.notes,
    effectiveDate: requirement.effectiveDate.toISOString(),
  };
}

export function toReviewView(row: any, names: Map<string, string>, evidenceCounts: Map<string, number>, actions: Map<string, LinkedActionView[]> = new Map()): ComplianceReviewView {
  return {
    id: row.id,
    assignmentId: row.assignmentId,
    requirementId: row.requirementId,
    careHomeId: row.careHomeId,
    reviewDate: row.reviewDate.toISOString(),
    reviewPeriod: row.reviewPeriod,
    reviewerId: row.reviewerId,
    reviewerName: names.get(row.reviewerId) ?? 'Unknown',
    previousStatus: row.previousStatus,
    newStatus: row.newStatus,
    comments: row.comments,
    riskAssessment: row.riskAssessment,
    outcome: row.outcome,
    approvalStatus: row.approvalStatus,
    approvedByName: row.approvedById ? (names.get(row.approvedById) ?? null) : null,
    approvedAt: row.approvedAt?.toISOString() ?? null,
    approvalComments: row.approvalComments,
    evidenceCount: evidenceCounts.get(row.id) ?? 0,
    actions: actions.get(row.id) ?? [],
    createdAt: row.createdAt.toISOString(),
  };
}
