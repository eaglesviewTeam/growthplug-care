import type { ComplianceRegisterRow, ComplianceRequirementSummary, ComplianceReviewView, LinkedActionView } from '@growthplug-care/shared-types';

/** Framework items linked to a requirement, loaded wherever a requirement is read. */
export const MAPPING_INCLUDE = {
  qualityStatements: { where: { isActive: true }, select: { id: true, reference: true, title: true, domain: true }, orderBy: { sortOrder: 'asc' as const } },
  kloes: { where: { isActive: true }, select: { id: true, reference: true, question: true, domain: true }, orderBy: { sortOrder: 'asc' as const } },
  regulations: { where: { isActive: true }, select: { id: true, reference: true, title: true }, orderBy: { reference: 'asc' as const } },
} as const;

export function toMappingRefs(requirement: any) {
  return {
    qualityStatements: (requirement.qualityStatements ?? []).map((item: any) => ({ id: item.id, reference: item.reference, label: item.title, domain: item.domain })),
    kloes: (requirement.kloes ?? []).map((item: any) => ({ id: item.id, reference: item.reference, label: item.question, domain: item.domain })),
    regulations: (requirement.regulations ?? []).map((item: any) => ({ id: item.id, reference: item.reference, label: item.title })),
  };
}

export const REGISTER_INCLUDE = {
  requirement: { include: { category: { select: { name: true } }, ...MAPPING_INCLUDE } },
  careHome: { select: { id: true, name: true } },
  owner: { select: { id: true, displayName: true } },
  reviews: { where: { approvalStatus: 'PENDING' as const }, select: { id: true } },
} as const;

/** Linked regulations when there are any, otherwise the free-text regulation or standard. */
function regulationLabel(requirement: any): string | null {
  const linked = (requirement.regulations ?? []).map((item: any) => item.reference);
  return linked.length ? linked.join(', ') : requirement.sourceReference ?? null;
}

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
    cqcDomains: row.requirement.cqcDomains ?? [],
    regulationReference: regulationLabel(row.requirement),
    source: row.requirement.source,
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
    cqcDomains: requirement.cqcDomains ?? [],
    ...toMappingRefs(requirement),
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
    identifiedIssues: row.identifiedIssues ?? null,
    recommendedActions: row.recommendedActions ?? null,
    nextReviewDate: row.nextReviewDate?.toISOString() ?? null,
    approvalStatus: row.approvalStatus,
    approvedByName: row.approvedById ? (names.get(row.approvedById) ?? null) : null,
    approvedAt: row.approvedAt?.toISOString() ?? null,
    approvalComments: row.approvalComments,
    evidenceCount: evidenceCounts.get(row.id) ?? 0,
    actions: actions.get(row.id) ?? [],
    createdAt: row.createdAt.toISOString(),
  };
}

type MappingIds = { qualityStatementIds?: string[]; kloeIds?: string[]; regulationIds?: string[] };
const toConnect = (ids?: string[]) => (ids?.length ? { connect: ids.map((id) => ({ id })) } : undefined);
const toSet = (ids: string[]) => ({ set: ids.map((id) => ({ id })) });

/** Prisma data that links a new requirement to framework items; nothing for ids that were not sent. */
export function connectMapping(dto: MappingIds) {
  const entries = { qualityStatements: toConnect(dto.qualityStatementIds), kloes: toConnect(dto.kloeIds), regulations: toConnect(dto.regulationIds) };
  return Object.fromEntries(Object.entries(entries).filter(([, value]) => value));
}

/** Prisma data that replaces the links of an existing requirement; a list that was not sent is left alone. */
export function setMapping(dto: MappingIds) {
  return {
    ...(dto.qualityStatementIds ? { qualityStatements: toSet(dto.qualityStatementIds) } : {}),
    ...(dto.kloeIds ? { kloes: toSet(dto.kloeIds) } : {}),
    ...(dto.regulationIds ? { regulations: toSet(dto.regulationIds) } : {}),
  };
}

const FIELD_LABELS: Array<[string, string]> = [
  ['title', 'Title'], ['riskLevel', 'Risk level'], ['frequency', 'Review frequency'], ['source', 'Where it comes from'],
  ['sourceReference', 'Regulation or standard'], ['description', 'What must be met'], ['evidenceRequired', 'Evidence expected'], ['notes', 'Notes'],
];

/** Plain-language lines for what a requirement edit changed, for its audit trail. */
export function describeRequirementChanges(before: Record<string, any>, after: Record<string, any>): string[] {
  const lines: string[] = [];
  const show = (value: unknown) => (value === null || value === undefined || value === '' ? 'blank' : String(value).replace(/_/g, ' ').toLowerCase());
  for (const [key, label] of FIELD_LABELS) {
    if (after[key] === undefined || (before[key] ?? '') === (after[key] ?? '')) continue;
    lines.push(['title', 'description', 'notes', 'evidenceRequired'].includes(key) ? `${label} changed` : `${label} changed from ${show(before[key])} to ${show(after[key])}`);
  }
  if (after['categoryId'] !== undefined && after['categoryId'] !== before['categoryId']) lines.push('Category changed');
  if (Array.isArray(after['cqcDomains']) && [...(before['cqcDomains'] ?? [])].sort().join() !== [...after['cqcDomains']].sort().join()) {
    lines.push(`CQC domains changed to ${after['cqcDomains'].length ? after['cqcDomains'].map(show).join(', ') : 'none'}`);
  }
  return lines;
}
