import type { CqcMappingState } from './cqc.interface';

export interface RequirementFormState extends CqcMappingState {
  title: string;
  categoryId: string;
  requirementReference: string;
  description: string;
  source: string;
  sourceReference: string;
  frequency: string;
  riskLevel: string;
  effectiveDate: string;
  ownerId: string;
  evidenceRequired: string;
  notes: string;
  applicability: string;
  regionIds: string[];
  careHomeIds: string[];
}

export interface ReviewFormState {
  newStatus: string;
  /** Defaults to today. */
  reviewDate: string;
  comments: string;
  identifiedIssues: string;
  recommendedActions: string;
  /** Only shown to people who can edit the requirement; otherwise it follows the review frequency. */
  nextReviewDate: string;
  riskAssessment: string;
  reviewPeriod: string;
  evidenceIds: string[];
}

/** The fields the Edit requirement form changes. Homes and owners are edited elsewhere. */
export interface RequirementEditState extends CqcMappingState {
  title: string;
  categoryId: string;
  description: string;
  source: string;
  sourceReference: string;
  frequency: string;
  riskLevel: string;
  evidenceRequired: string;
  notes: string;
}

/** One tile of the Compliance overview: a headline number with a few supporting counts. */
export interface OverviewTileProps {
  title: string;
  value: number;
  caption: string;
  href: string;
  stats: Array<{ label: string; value: string | number }>;
}
