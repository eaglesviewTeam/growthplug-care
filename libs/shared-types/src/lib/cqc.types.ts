import type { CqcDomain, CqcRating } from './enums.types';
import type { FrameworkItemStatus } from './cqc-assessment.types';

/** Where a submission waiting for approval came from. All of them share the one approvals queue. */
export const APPROVAL_SOURCES = ['COMPLIANCE_REGISTER', 'CQC_ASSESSMENT', 'EVIDENCE_REVIEW', 'IMPROVEMENT_ACTION'] as const;
export type ApprovalSource = (typeof APPROVAL_SOURCES)[number];

/** Which kind of framework item a submission is assessed against. */
export type AssessmentFrameworkMode = 'QUALITY_STATEMENTS' | 'KLOES' | 'BOTH';

/** A set of assessment standards requirements are mapped to, such as the CQC single assessment framework. */
export interface AssessmentFrameworkView {
  id: string;
  name: string;
  description: string | null;
  isActive: boolean;
  statementCount: number;
  kloeCount: number;
  /** True while the wording is demo content nobody has reviewed. */
  isSample: boolean;
}

export interface QualityStatementView {
  id: string;
  frameworkId: string;
  frameworkName: string;
  domain: CqcDomain;
  reference: string;
  title: string;
  description: string | null;
  sortOrder: number;
  isActive: boolean;
  requirementCount: number;
  /** The questions an assessor answers, expected outcomes and evidence for this statement. */
  assessmentQuestions: string[];
  expectedOutcomes: string | null;
  evidenceRequirements: string | null;
  version: number;
  status: FrameworkItemStatus;
  regulations: Array<{ id: string; reference: string; title: string }>;
}

export interface KloeView {
  id: string;
  frameworkId: string;
  frameworkName: string;
  domain: CqcDomain;
  reference: string;
  question: string;
  description: string | null;
  sortOrder: number;
  isActive: boolean;
  requirementCount: number;
  assessmentQuestions: string[];
  expectedOutcomes: string | null;
  evidenceRequirements: string | null;
  version: number;
  status: FrameworkItemStatus;
  regulations: Array<{ id: string; reference: string; title: string }>;
}

export interface RegulationView {
  id: string;
  reference: string;
  title: string;
  description: string | null;
  isActive: boolean;
  requirementCount: number;
  domains: CqcDomain[];
  expectedEvidence: string | null;
  version: number;
  /** True while the wording is demo content nobody has reviewed. */
  isSample: boolean;
}

/** A regulation with everything linked to it. */
export interface RegulationDetail extends RegulationView {
  statements: Array<{ id: string; reference: string; title: string; domain: CqcDomain }>;
  kloes: Array<{ id: string; reference: string; question: string; domain: CqcDomain }>;
  /** The care homes that have a requirement linked to this regulation. */
  careHomes: Array<{ id: string; name: string }>;
  versions: Array<{ version: number; changedByName: string | null; changedAt: string; title: string }>;
}

/** One version of a quality statement or KLOE. The first entry is the version in use; the rest are the wording it replaced. */
export interface FrameworkItemVersionView {
  version: number;
  current: boolean;
  /** Who made the edit that replaced this wording; empty for the version in use. */
  changedByName: string | null;
  changedAt: string;
  reference: string;
  heading: string;
  description: string | null;
  assessmentQuestions: string[];
  expectedOutcomes: string | null;
  evidenceRequirements: string | null;
}

/** A framework item as it appears on a requirement. */
export interface CqcMappingRef {
  id: string;
  reference: string;
  label: string;
  domain?: CqcDomain;
}

export interface CqcDomainPerformance {
  domain: CqcDomain;
  /** Null when nothing mapped to the domain has been assessed yet. */
  rating: CqcRating | null;
  applicable: number;
  compliant: number;
  partlyCompliant: number;
  nonCompliant: number;
  /** Applicable requirements with no approved assessment yet, or whose evidence has lapsed. */
  notYetEvidenced: number;
  /** Compliant requirements as a whole percentage of those that apply. Null with no applicable requirements. */
  compliantPercent: number | null;
  /** Plain-language reason for the rating, for example "One critical requirement is not compliant". */
  reason: string;
}

/**
 * Indicative CQC performance. It is worked out only from requirements mapped to a CQC domain and is separate
 * from the general compliance percentage; the two are never combined.
 */
export interface CqcPerformanceResult {
  overall: CqcRating | null;
  overallReason: string;
  domains: CqcDomainPerformance[];
  mappedRequirements: number;
}
