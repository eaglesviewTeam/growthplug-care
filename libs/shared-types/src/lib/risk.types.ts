import type { LinkedActionView } from './corrective-action.types';
import type { RiskLevel } from './enums.types';

export * from './risk-scoring.helpers';

export const RISK_CATEGORIES = [
  'Clinical care',
  'Medication',
  'Safeguarding',
  'Health and safety',
  'Fire safety',
  'Infection control',
  'Staffing',
  'Environment and equipment',
  'Regulatory and compliance',
  'Financial',
  'Reputational',
  'Information governance',
  'Other',
] as const;
export type RiskCategory = (typeof RISK_CATEGORIES)[number];

export const RISK_STATUSES = ['OPEN', 'MITIGATING', 'ACCEPTED', 'CLOSED'] as const;
export type RiskStatus = (typeof RISK_STATUSES)[number];

/** Statuses a risk can be moved to by the status endpoint. */
export const RISK_STATUS_TARGETS = ['OPEN', 'MITIGATING', 'ACCEPTED', 'CLOSED'] as const;

export const CONTROL_EFFECTIVENESS_LEVELS = ['NONE', 'WEAK', 'PARTIAL', 'STRONG'] as const;
export type ControlEffectiveness = (typeof CONTROL_EFFECTIVENESS_LEVELS)[number];

export const RISK_BASES = ['inherent', 'residual'] as const;
export type RiskBasis = (typeof RISK_BASES)[number];

/** A risk is graded with the same four levels used elsewhere (low to critical). */
export type RiskBand = RiskLevel;

export interface RiskBandThresholds {
  /** Highest score that still counts as low. */
  low: number;
  /** Highest score that still counts as medium. */
  medium: number;
  /** Highest score that still counts as high; anything above is critical. */
  high: number;
}

export interface RiskScoringModelInput {
  likelihoodLabels: string[];
  impactLabels: string[];
  bandThresholds: RiskBandThresholds;
  controlReductions: Record<ControlEffectiveness, number>;
}

export interface RiskScoringModelView extends RiskScoringModelInput {
  /** True when the organisation has not saved its own model and the built-in 5 x 5 applies. */
  isDefault: boolean;
  updatedAt: string | null;
}

export interface RiskSummary {
  id: string;
  reference: string;
  title: string;
  category: string;
  careHomeId: string;
  careHomeName: string;
  ownerId: string;
  ownerName: string;
  status: RiskStatus;
  likelihood: number;
  impact: number;
  /** The after-controls rating on the same grid as the before-controls one. Null on risks scored the older way. */
  residualLikelihood: number | null;
  residualImpact: number | null;
  inherentScore: number;
  residualScore: number;
  /** Bands are worked out with the model in force today, so a changed model shows at once. */
  inherentBand: RiskBand;
  residualBand: RiskBand;
  controlEffectiveness: ControlEffectiveness;
  reviewDate: string;
  isReviewOverdue: boolean;
}

export interface RiskDetail extends RiskSummary {
  description: string;
  identifiedAt: string;
  existingControls: string | null;
  mitigationPlan: string | null;
  actionOwnerId: string | null;
  actionOwnerName: string | null;
  closedAt: string | null;
  createdAt: string;
  linkedActions: LinkedActionView[];
  permissions: {
    canEdit: boolean;
    canClose: boolean;
    canRaiseAction: boolean;
  };
}

/** A category a risk can be filed under; one with a care home is offered only there. */
export interface RiskCategoryView {
  id: string;
  name: string;
  careHomeId: string | null;
}

export interface RiskHeatMapCell {
  likelihood: number;
  impact: number;
  score: number;
  band: RiskBand;
  count: number;
}

export interface RiskHeatMap {
  basis: RiskBasis;
  likelihoodLabels: string[];
  impactLabels: string[];
  cells: RiskHeatMapCell[];
  total: number;
}

export interface RiskStats {
  /** Risks that are open or being mitigated. */
  open: number;
  /** Open risks whose residual score is in the critical band today. */
  critical: number;
  high: number;
  reviewsOverdue: number;
  /** Mean residual score of open risks, one decimal place; null when there are none. */
  averageResidual: number | null;
}

export interface RecalculateResult {
  checked: number;
  changed: number;
  /** Ratings that no longer fit a smaller matrix and were brought back inside it. */
  clamped: number;
}

/** Days until the next review once a risk is reviewed, by its residual band. */
export const REVIEW_DAYS_BY_BAND: Record<RiskBand, number> = { CRITICAL: 30, HIGH: 90, MEDIUM: 180, LOW: 365 };
/** Reminders start this many days before a review falls due. */
export const REVIEW_REMINDER_DAYS = 7;
