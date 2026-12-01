import type { CqcDomain, CqcRating } from './enums.types';

export const CQC_ASSESSMENT_STATUSES = ['DRAFT', 'IN_PROGRESS', 'PENDING_REVIEW', 'APPROVED', 'RETURNED'] as const;
export type CqcAssessmentStatus = (typeof CQC_ASSESSMENT_STATUSES)[number];

export const CQC_ASSESSMENT_TYPES = ['INITIAL', 'PERIODIC', 'FOLLOW_UP'] as const;
export type CqcAssessmentType = (typeof CQC_ASSESSMENT_TYPES)[number];

export const CQC_FRAMEWORK_KINDS = ['QUALITY_STATEMENTS', 'KLOES'] as const;
export type CqcFrameworkKind = (typeof CQC_FRAMEWORK_KINDS)[number];

export const FRAMEWORK_ITEM_STATUSES = ['DRAFT', 'PUBLISHED', 'ARCHIVED'] as const;
export type FrameworkItemStatus = (typeof FRAMEWORK_ITEM_STATUSES)[number];

export const METHODOLOGY_STATUSES = ['DRAFT', 'ACTIVE', 'RETIRED'] as const;
export type MethodologyStatus = (typeof METHODOLOGY_STATUSES)[number];

/**
 * The rules the rating engine follows. Scores run from 1 (Inadequate) to 4 (Outstanding). Each version is kept, and every
 * rating records which version produced it.
 */
export interface CqcRatingRules {
  /** The lowest average score that earns each rating; anything below the last is Inadequate. */
  criteria: { outstandingMinScore: number; goodMinScore: number; requiresImprovementMinScore: number };
  aggregation: {
    /** How the responses in a domain combine: their average, or the weakest one. */
    domainMethod: 'AVERAGE' | 'LOWEST';
    /** How the domain ratings combine into the overall rating. */
    overallMethod: 'AVERAGE' | 'LOWEST';
  };
  /** Serious concerns cap a domain's rating, whatever the responses say. */
  risk: { criticalConcernCap: CqcRating; highConcernCap: CqcRating };
  evidence: {
    /** Share of rated responses that need evidence behind them. */
    minimumCoveragePercent: number;
    /** Below the minimum: hold the rating back, or cap it at Good. */
    belowMinimum: 'INSUFFICIENT_EVIDENCE' | 'CAP_AT_GOOD';
  };
  /** When a person must look at the result before it can be approved. */
  override: { manualReviewWhenInsufficient: boolean; manualReviewWhenInadequate: boolean; manualReviewWhenCapped: boolean };
}

export const DEFAULT_CQC_RATING_RULES: CqcRatingRules = {
  criteria: { outstandingMinScore: 3.5, goodMinScore: 2.5, requiresImprovementMinScore: 1.5 },
  aggregation: { domainMethod: 'AVERAGE', overallMethod: 'LOWEST' },
  risk: { criticalConcernCap: 'INADEQUATE', highConcernCap: 'REQUIRES_IMPROVEMENT' },
  evidence: { minimumCoveragePercent: 60, belowMinimum: 'INSUFFICIENT_EVIDENCE' },
  override: { manualReviewWhenInsufficient: true, manualReviewWhenInadequate: true, manualReviewWhenCapped: true },
};

export interface CqcMethodologyView {
  id: string;
  name: string;
  version: number;
  status: MethodologyStatus;
  rules: CqcRatingRules;
  notes: string | null;
  activatedAt: string | null;
  createdAt: string;
}

export type DomainResultStatus = 'RATED' | 'INSUFFICIENT_EVIDENCE' | 'NOT_ASSESSED';
export type OverallResultStatus = 'RATED' | 'PARTIAL' | 'INSUFFICIENT_EVIDENCE' | 'NOT_ASSESSED';

export interface CqcDomainAssessmentResult {
  domain: CqcDomain;
  status: DomainResultStatus;
  /** Null unless the domain is rated. An insufficient-evidence domain is never given a rating. */
  rating: CqcRating | null;
  score: number | null;
  itemsTotal: number;
  itemsRated: number;
  evidenceCoveragePercent: number | null;
  concerns: { critical: number; high: number };
  /** Why the domain came out as it did, one plain sentence per step. */
  explanation: string[];
}

/** What the engine produced for an assessment. It is an indicative result until a manager approves it. */
export interface CqcAssessmentResult {
  overall: { status: OverallResultStatus; rating: CqcRating | null; explanation: string[] };
  domains: CqcDomainAssessmentResult[];
  methodologyVersion: number;
  methodologyName: string;
  requiresManualReview: boolean;
  reviewReasons: string[];
  generatedAt: string;
}

export interface CqcAssessmentItemView {
  id: string;
  itemKind: 'STATEMENT' | 'KLOE';
  sourceId: string;
  reference: string;
  title: string;
  description: string | null;
  domain: CqcDomain;
  questions: string[];
  expectedOutcomes: string | null;
  sourceVersion: number;
  rating: CqcRating | null;
  insufficientEvidence: boolean;
  comments: string | null;
  /** Verified evidence linked to this item for the home. */
  evidenceCount: number;
  /** Regulations that apply to this item. */
  regulations: Array<{ id: string; reference: string; title: string }>;
}

export interface CqcAssessmentSummary {
  id: string;
  reference: string;
  name: string;
  careHomeId: string;
  careHomeName: string;
  frameworkKind: CqcFrameworkKind;
  frameworkVersion: string;
  domains: CqcDomain[];
  periodStart: string;
  periodEnd: string;
  leadId: string;
  leadName: string;
  type: CqcAssessmentType;
  status: CqcAssessmentStatus;
  /** The approved overall rating; null until the assessment is approved. */
  rating: CqcRating | null;
  itemsTotal: number;
  itemsAnswered: number;
  submittedAt: string | null;
  decidedAt: string | null;
}

export interface CqcAssessmentDetail extends CqcAssessmentSummary {
  items: CqcAssessmentItemView[];
  result: CqcAssessmentResult | null;
  approvedResult: CqcAssessmentResult | null;
  decisionComments: string | null;
  decidedByName: string | null;
  submittedByName: string | null;
  /** The people who can act on it right now, as the API sees it. */
  can: { respond: boolean; submit: boolean; decide: boolean };
}

export interface CqcOverviewRegulation {
  id: string;
  reference: string;
  title: string;
  requirements: number;
  compliant: number;
  partlyCompliant: number;
  nonCompliant: number;
  notAssessed: number;
  position: 'COMPLIANT' | 'GAPS' | 'BREACH' | 'NOT_ASSESSED';
}

/** Everything on the CQC Overview page. The approved assessment and the register-based indication are kept apart. */
export interface CqcOverview {
  /** The most recent approved assessment; null when none has been approved. */
  latestApproved: {
    id: string;
    name: string;
    careHomeName: string;
    decidedAt: string;
    overall: CqcAssessmentResult['overall'];
    domains: Array<{ domain: CqcDomain; status: CqcDomainAssessmentResult['status']; rating: CqcRating | null; explanation: string[] }>;
    methodologyVersion: number;
  } | null;
  assessments: {
    total: number;
    byStatus: Record<CqcAssessmentStatus, number>;
    /** Items answered across assessments still being worked on, as a percentage. */
    completionPercent: number | null;
  };
  /** How the items in the latest approved assessments were rated. */
  itemPerformance: Array<{ kind: 'STATEMENT' | 'KLOE'; OUTSTANDING: number; GOOD: number; REQUIRES_IMPROVEMENT: number; INADEQUATE: number; insufficientEvidence: number }>;
  regulatory: CqcOverviewRegulation[];
  improvementActions: { open: number; overdue: number; serious: number };
  overdue: { evidence: number; reviews: number };
  lastAssessmentAt: string | null;
}

export const EVIDENCE_SUPPORT_TYPES = ['ComplianceRequirement', 'QualityStatement', 'Kloe', 'Regulation', 'Audit', 'CorrectiveAction'] as const;
export type EvidenceSupportType = (typeof EVIDENCE_SUPPORT_TYPES)[number];

export type EvidenceRegisterStatus = 'VERIFIED' | 'PENDING' | 'REJECTED' | 'EXPIRED';

/** One line of the central evidence register, with everything the evidence supports. */
export interface EvidenceRegisterRow {
  id: string;
  title: string;
  /** The type of evidence, such as a policy or an audit. */
  category: string | null;
  source: string;
  careHomeId: string | null;
  careHomeName: string | null;
  description: string | null;
  fileName: string;
  /** Set when it is a record from another part of the app rather than an uploaded file. */
  recordType: string | null;
  recordId: string | null;
  domains: CqcDomain[];
  links: Array<{ id: string; entityType: EvidenceSupportType; entityId: string; label: string }>;
  status: EvidenceRegisterStatus;
  evidenceDate: string | null;
  expiryDate: string | null;
  verifiedByName: string | null;
  uploadedByName: string;
  createdAt: string;
}

/** A record in another module (audit, policy, incident, complaint or training course) that can be used as evidence without uploading anything. */
export interface LinkableRecord {
  recordType: 'Audit' | 'Document' | 'Incident' | 'Complaint' | 'TrainingCourse';
  recordId: string;
  title: string;
  reference: string;
  source: string;
  careHomeId: string | null;
  alreadyEvidence: boolean;
}
