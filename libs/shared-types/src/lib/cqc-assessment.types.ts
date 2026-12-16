import type { CqcScoringRules, FrameworkQuestion, ItemScore, QuestionResponse } from './cqc-scoring.types';
import { DEFAULT_CQC_SCORING_RULES } from './cqc-scoring.types';
import type { CqcDomain, CqcRating } from './enums.types';

/** Draft inspections are scheduled repeats that have not started; the rest follow the review then approval steps. */
export const CQC_ASSESSMENT_STATUSES = ['DRAFT', 'IN_PROGRESS', 'PENDING_REVIEW', 'PENDING_APPROVAL', 'APPROVED', 'RETURNED'] as const;
export type CqcAssessmentStatus = (typeof CQC_ASSESSMENT_STATUSES)[number];

/** INITIAL is kept for inspections made before it was retired; new inspections cannot choose it. */
export const CQC_ASSESSMENT_TYPES = ['INITIAL', 'PERIODIC', 'FOLLOW_UP', 'ONE_OFF_TRIAL'] as const;
export type CqcAssessmentType = (typeof CQC_ASSESSMENT_TYPES)[number];
export const SELECTABLE_ASSESSMENT_TYPES = ['ONE_OFF_TRIAL', 'PERIODIC', 'FOLLOW_UP'] as const;

/** Who carries out the inspection. The first three are mock inspections; EXTERNAL is an outside assessor or inspector. */
export const INSPECTION_CATEGORIES = ['INTERNAL', 'CROSS_HOME', 'ORGANISATION', 'EXTERNAL'] as const;
export type InspectionCategory = (typeof INSPECTION_CATEGORIES)[number];
export const MOCK_INSPECTION_CATEGORIES: readonly InspectionCategory[] = ['INTERNAL', 'CROSS_HOME', 'ORGANISATION'];

export const CQC_FRAMEWORK_KINDS = ['QUALITY_STATEMENTS', 'KLOES'] as const;
export type CqcFrameworkKind = (typeof CQC_FRAMEWORK_KINDS)[number];

export const FRAMEWORK_ITEM_STATUSES = ['DRAFT', 'PUBLISHED', 'ARCHIVED'] as const;
export type FrameworkItemStatus = (typeof FRAMEWORK_ITEM_STATUSES)[number];

export const METHODOLOGY_STATUSES = ['DRAFT', 'ACTIVE', 'RETIRED'] as const;
export type MethodologyStatus = (typeof METHODOLOGY_STATUSES)[number];

/** How often a periodic inspection repeats. */
export const RECURRENCE_FREQUENCIES = ['WEEKLY', 'MONTHLY', 'QUARTERLY', 'YEARLY'] as const;
export type RecurrenceFrequency = (typeof RECURRENCE_FREQUENCIES)[number];

/** A repeat rule in the style of a calendar: every `interval` weeks, months, quarters or years, `occurrences` times. */
export interface InspectionRecurrence {
  frequency: RecurrenceFrequency;
  interval: number;
  occurrences: number;
}

/**
 * The rules the rating engine follows. Each item is scored in points and given a rating from the percentage bands in
 * `scoring`; domains then combine their item ratings on a 1 (Inadequate) to 4 (Outstanding) scale. Each version is
 * kept, and every result records which version produced it.
 */
export interface CqcRatingRules {
  scoring: CqcScoringRules;
  /** The lowest average item score (1 to 4) that earns each rating for a domain; anything below the last is Inadequate. */
  criteria: { outstandingMinScore: number; goodMinScore: number; requiresImprovementMinScore: number };
  aggregation: {
    /** How the item ratings in a domain combine: their average, or the weakest one. */
    domainMethod: 'AVERAGE' | 'LOWEST';
    /** How the domain ratings combine into the overall rating. */
    overallMethod: 'AVERAGE' | 'LOWEST';
  };
  /** Serious concerns cap a domain's rating, whatever the responses say. */
  risk: { criticalConcernCap: CqcRating; highConcernCap: CqcRating };
  /** When a person must look at the result before it can be approved. */
  override: { manualReviewWhenInadequate: boolean; manualReviewWhenCapped: boolean; manualReviewWhenOverridden: boolean };
}

export const DEFAULT_CQC_RATING_RULES: CqcRatingRules = {
  scoring: DEFAULT_CQC_SCORING_RULES,
  criteria: { outstandingMinScore: 3.5, goodMinScore: 2.5, requiresImprovementMinScore: 1.5 },
  aggregation: { domainMethod: 'AVERAGE', overallMethod: 'LOWEST' },
  risk: { criticalConcernCap: 'INADEQUATE', highConcernCap: 'REQUIRES_IMPROVEMENT' },
  override: { manualReviewWhenInadequate: true, manualReviewWhenCapped: true, manualReviewWhenOverridden: true },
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

/** INSUFFICIENT_EVIDENCE only appears on results worked out before evidence was judged question by question. */
export type DomainResultStatus = 'RATED' | 'INSUFFICIENT_EVIDENCE' | 'NOT_ASSESSED';
export type OverallResultStatus = 'RATED' | 'PARTIAL' | 'INSUFFICIENT_EVIDENCE' | 'NOT_ASSESSED';

export interface CqcDomainAssessmentResult {
  domain: CqcDomain;
  status: DomainResultStatus;
  rating: CqcRating | null;
  /** Average item rating on the 1 to 4 scale. */
  score: number | null;
  /** Average points percentage of the items scored in points. */
  percent?: number | null;
  itemsTotal: number;
  itemsRated: number;
  evidenceCoveragePercent: number | null;
  concerns: { critical: number; high: number };
  /** Why the domain came out as it did, one plain sentence per step. */
  explanation: string[];
}

/** What the engine produced for an inspection. It is an indicative result until a manager approves it. */
export interface CqcAssessmentResult {
  overall: { status: OverallResultStatus; rating: CqcRating | null; explanation: string[] };
  domains: CqcDomainAssessmentResult[];
  methodologyVersion: number;
  methodologyName: string;
  requiresManualReview: boolean;
  reviewReasons: string[];
  generatedAt: string;
}

/** One piece of evidence attached to an answer, enough to show and open it. */
export interface AttachedEvidence {
  id: string;
  title: string;
  fileName: string;
  mimeType: string;
  status: 'VERIFIED' | 'PENDING' | 'REJECTED' | 'EXPIRED';
}

export interface CqcAssessmentItemView {
  id: string;
  itemKind: 'STATEMENT' | 'KLOE';
  sourceId: string;
  reference: string;
  title: string;
  description: string | null;
  domain: CqcDomain;
  domains: CqcDomain[];
  questions: FrameworkQuestion[];
  responses: QuestionResponse[];
  expectedOutcomes: string | null;
  evidenceRequirements: string | null;
  breachIndicators: string[];
  sourceVersion: number;
  /** The rating in force: the calculated one, or a person's own when they overrode it. */
  rating: CqcRating | null;
  calculated: ItemScore;
  ratingOverridden: boolean;
  overrideReason: string | null;
  /** Only on inspections made before evidence was judged question by question. */
  insufficientEvidence: boolean;
  comments: string | null;
  /** Evidence attached to this item's answers, plus verified evidence already linked to the framework item. */
  evidenceCount: number;
  evidence: AttachedEvidence[];
  regulations: Array<{ id: string; reference: string; title: string }>;
  /** The improvement action raised for this item. */
  action: { id: string; reference: string; status: string } | null;
}

/** A person on the inspection team. */
export interface TeamMember {
  id: string;
  name: string;
}

export interface CqcAssessmentSummary {
  id: string;
  reference: string;
  name: string;
  careHomeId: string;
  careHomeName: string;
  frameworkKind: CqcFrameworkKind;
  frameworkVersion: string;
  frameworkNames: string[];
  domains: CqcDomain[];
  periodStart: string;
  periodEnd: string;
  leadId: string;
  leadName: string;
  type: CqcAssessmentType;
  category: InspectionCategory;
  status: CqcAssessmentStatus;
  /** The approved overall rating; null until the inspection is approved. */
  rating: CqcRating | null;
  itemsTotal: number;
  itemsAnswered: number;
  submittedAt: string | null;
  decidedAt: string | null;
  /** Who the inspection is waiting on, when it is waiting on someone. */
  waitingOn: TeamMember | null;
  seriesId: string | null;
}

export interface CqcAssessmentDetail extends CqcAssessmentSummary {
  items: CqcAssessmentItemView[];
  result: CqcAssessmentResult | null;
  approvedResult: CqcAssessmentResult | null;
  decisionComments: string | null;
  reviewComments: string | null;
  decidedByName: string | null;
  submittedByName: string | null;
  reviewedByName: string | null;
  members: TeamMember[];
  reviewer: TeamMember | null;
  approver: TeamMember | null;
  externalBody: string | null;
  relatedAction: { id: string; reference: string; title: string } | null;
  connectedAssessment: { id: string; reference: string; name: string } | null;
  /** The official inspection this one follows, when it did not follow a mock one. */
  connectedOutcome: { id: string; reference: string; name: string } | null;
  recurrence: InspectionRecurrence | null;
  scoring: CqcScoringRules;
  /** What this person can do right now, as the API sees it. */
  can: { respond: boolean; submit: boolean; review: boolean; decide: boolean; start: boolean; duplicate: boolean; raiseActions: boolean };
}

/** A framework item offered under "Assess against" when an inspection is set up. */
export interface AssessableItem {
  id: string;
  frameworkId: string;
  frameworkName: string;
  itemKind: 'STATEMENT' | 'KLOE';
  reference: string;
  title: string;
  domains: CqcDomain[];
  questionCount: number;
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

/** How the items of one framework were rated in each home's latest approved inspection. */
export interface FrameworkPerformanceRow {
  frameworkId: string;
  frameworkName: string;
  itemLabel: string;
  itemsInFramework: number;
  OUTSTANDING: number;
  GOOD: number;
  REQUIRES_IMPROVEMENT: number;
  INADEQUATE: number;
  notRated: number;
}

/** Everything on the CQC Overview page. The approved inspection and the register-based indication are kept apart. */
export interface CqcOverview {
  latestApproved: {
    id: string;
    name: string;
    /** The care home, or "All care homes" when the figures average each home's newest approval. */
    careHomeName: string;
    homesCounted: number;
    decidedAt: string;
    overall: CqcAssessmentResult['overall'];
    domains: Array<{ domain: CqcDomain; status: CqcDomainAssessmentResult['status']; rating: CqcRating | null; explanation: string[] }>;
    methodologyVersion: number;
  } | null;
  assessments: {
    total: number;
    byStatus: Record<CqcAssessmentStatus, number>;
    /** Items answered across inspections still being worked on, as a percentage. */
    completionPercent: number | null;
  };
  /** One row per framework, so frameworks are never merged unless an inspection combined them. */
  frameworkPerformance: FrameworkPerformanceRow[];
  regulatory: CqcOverviewRegulation[];
  improvementActions: { open: number; overdue: number; serious: number };
  overdue: { evidence: number; reviews: number };
  lastAssessmentAt: string | null;
  latestOfficial: { careHomeName: string; inspectedAt: string; overallRating: CqcRating } | null;
}

/** The published result of an official inspection. */
export interface InspectionOutcomeView {
  id: string;
  reference: string;
  careHomeId: string;
  careHomeName: string;
  inspectorBody: string;
  inspectedAt: string;
  publishedAt: string | null;
  overallRating: CqcRating;
  domainRatings: Partial<Record<CqcDomain, CqcRating>>;
  summary: string | null;
  reportUrl: string | null;
  createdAt: string;
  /** Set when the outcome is archived: kept for the record, out of the working lists. */
  archivedAt: string | null;
  /** Actions raised from this report that are still open. */
  openActionCount: number;
}
