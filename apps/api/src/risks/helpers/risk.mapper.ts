import {
  riskBandFor,
  type ControlEffectiveness,
  type RiskScoringModelInput,
  type RiskStatus,
  type RiskSummary,
} from '@growthplug-care/shared-types';
import { REVIEWED_RISK_STATUSES } from '../constants/risk.constants';

export const RISK_SUMMARY_INCLUDE = {
  careHome: { select: { name: true } },
  owner: { select: { displayName: true } },
} as const;

/** True when the review date has passed and the risk is still under review. */
export function isReviewOverdue(row: { status: string; reviewDate: Date }, today: Date): boolean {
  return (REVIEWED_RISK_STATUSES as readonly string[]).includes(row.status) && row.reviewDate < today;
}

export function toRiskSummary(row: any, model: RiskScoringModelInput, today: Date): RiskSummary {
  return {
    id: row.id,
    reference: row.reference,
    title: row.title,
    category: row.category,
    careHomeId: row.careHomeId,
    careHomeName: row.careHome.name,
    ownerId: row.ownerId,
    ownerName: row.owner.displayName,
    status: row.status as RiskStatus,
    likelihood: row.likelihood,
    impact: row.impact,
    residualLikelihood: row.residualLikelihood ?? null,
    residualImpact: row.residualImpact ?? null,
    inherentScore: row.inherentScore,
    residualScore: row.residualScore,
    inherentBand: riskBandFor(row.inherentScore, model.bandThresholds),
    residualBand: riskBandFor(row.residualScore, model.bandThresholds),
    controlEffectiveness: row.controlEffectiveness as ControlEffectiveness,
    reviewDate: row.reviewDate.toISOString(),
    isReviewOverdue: isReviewOverdue(row, today),
  };
}
