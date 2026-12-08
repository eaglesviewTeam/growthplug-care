import type { ApprovalSource, AssessmentFrameworkMode, CqcMappingRef } from './cqc.types';
import type { LinkedActionView } from './corrective-action.types';
import type {
  ApprovalStatus,
  ComplianceFrequency,
  ComplianceSource,
  ComplianceStatus,
  CqcDomain,
  CqcRating,
  RiskLevel,
} from './enums.types';

export interface ComplianceCategoryView {
  id: string;
  name: string;
  isActive: boolean;
  requirementCount?: number;
}

export interface ComplianceAssignmentView {
  id: string;
  careHomeId: string;
  careHomeName: string;
  ownerId: string | null;
  ownerName: string | null;
  status: ComplianceStatus;
  lastReviewedAt: string | null;
  nextReviewDate: string | null;
  isOverdue: boolean;
  pendingReviewId: string | null;
}

export interface ComplianceRequirementView {
  id: string;
  reference: string;
  title: string;
  requirementReference: string | null;
  categoryId: string;
  categoryName: string;
  description: string | null;
  source: ComplianceSource;
  sourceReference: string | null;
  applicability: string;
  responsibleDepartmentId: string | null;
  ownerId: string | null;
  ownerName: string | null;
  frequency: ComplianceFrequency;
  effectiveDate: string;
  evidenceRequired: string | null;
  riskLevel: RiskLevel;
  /** CQC domains this requirement contributes to. Optional: empty means the requirement is general compliance with no CQC link. */
  cqcDomains: CqcDomain[];
  qualityStatements: CqcMappingRef[];
  kloes: CqcMappingRef[];
  regulations: CqcMappingRef[];
  notes: string | null;
  isActive: boolean;
  assignments: ComplianceAssignmentView[];
  createdAt: string;
}

/** One row of the register: a requirement as it stands in one home. */
export interface ComplianceRegisterRow {
  assignmentId: string;
  requirementId: string;
  reference: string;
  title: string;
  categoryName: string;
  careHomeId: string;
  careHomeName: string;
  ownerName: string | null;
  riskLevel: RiskLevel;
  cqcDomains: CqcDomain[];
  /** Regulation or framework the requirement comes from, such as "Regulation 12". */
  regulationReference: string | null;
  source: ComplianceSource;
  frequency: ComplianceFrequency;
  status: ComplianceStatus;
  lastReviewedAt: string | null;
  nextReviewDate: string | null;
  isOverdue: boolean;
  pendingApproval: boolean;
}

export interface ComplianceReviewView {
  id: string;
  assignmentId: string;
  requirementId: string;
  requirementTitle?: string;
  careHomeId: string;
  careHomeName?: string;
  /** The next four are filled on the approvals queue. */
  source?: ApprovalSource;
  framework?: AssessmentFrameworkMode | null;
  cqcDomains?: CqcDomain[];
  /** The rating the submission proposes, for CQC assessments. Compliance reviews carry none. */
  ratingSubmitted?: CqcRating | null;
  /** On the approvals queue: the page the row opens, for submissions that are not compliance reviews. */
  openLink?: string;
  reviewDate: string;
  reviewPeriod: string | null;
  reviewerId: string;
  reviewerName: string;
  previousStatus: ComplianceStatus;
  newStatus: ComplianceStatus;
  comments: string | null;
  riskAssessment: RiskLevel | null;
  outcome: string | null;
  identifiedIssues: string | null;
  recommendedActions: string | null;
  /** The next review date the reviewer proposed, if any. */
  nextReviewDate: string | null;
  approvalStatus: ApprovalStatus;
  approvedByName: string | null;
  approvedAt: string | null;
  approvalComments: string | null;
  evidenceCount: number;
  /** Corrective actions raised because this review found a gap. */
  actions: LinkedActionView[];
  createdAt: string;
}

export type ComplianceStatusBreakdown = Record<ComplianceStatus, number>;

export interface ComplianceScore {
  /** Compliant requirements as a share of those that apply, as a whole percentage. */
  score: number;
  applicable: number;
  breakdown: ComplianceStatusBreakdown;
}

export interface ComplianceRequirementSummary {
  id: string;
  reference: string;
  title: string;
  requirementReference: string | null;
  description: string | null;
  categoryName: string;
  source: ComplianceSource;
  sourceReference: string | null;
  evidenceRequired: string | null;
  frequency: ComplianceFrequency;
  riskLevel: RiskLevel;
  cqcDomains: CqcDomain[];
  qualityStatements: CqcMappingRef[];
  kloes: CqcMappingRef[];
  regulations: CqcMappingRef[];
  notes: string | null;
  effectiveDate: string;
}

/** One requirement in one home, with its full review history. */
export interface ComplianceAssignmentDetail {
  row: ComplianceRegisterRow;
  requirement: ComplianceRequirementSummary;
  ownerId: string | null;
  reviews: ComplianceReviewView[];
}
