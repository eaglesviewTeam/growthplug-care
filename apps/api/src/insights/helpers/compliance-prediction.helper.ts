import type { RiskLevel } from '@growthplug-care/shared-types';
import { APPROVAL_LAG_BAD_DAYS, COMPLIANCE_PREDICTION_WEIGHTS, OWNER_LOAD_BAD, PREDICTION_CRITICAL, PREDICTION_HIGH, PREDICTION_THRESHOLD, PROXIMITY_WINDOW_DAYS } from '../constants/insight.constants';

const clamp = (value: number) => Math.min(1, Math.max(0, value));
const round = (value: number, places = 2) => Math.round(value * 10 ** places) / 10 ** places;

export interface CompliancePredictionInput {
  /** Days until the next review is due; negative when it is already late. */
  daysToDue: number;
  /** Share (0 to 1) of recent review gaps that ran longer than the schedule allows. */
  lateReviewRate: number;
  /** Average days a submitted review waited for approval. */
  averageApprovalDays: number | null;
  /** Share (0 to 1) of recent reviews that were sent back. */
  returnedRate: number;
  /** Days until the nearest evidence file expires, or null when none is recorded. */
  daysToEvidenceExpiry: number | null;
  /** How many reviews the owner has overdue or due within 14 days. */
  ownerOpenReviews: number;
  status: 'COMPLIANT' | 'PARTIALLY_COMPLIANT' | 'NON_COMPLIANT' | 'NOT_ASSESSED' | 'EXPIRED' | 'UNDER_REVIEW' | 'NOT_APPLICABLE';
  /** A review has already been submitted and is waiting for approval. */
  reviewSubmitted: boolean;
}

export interface PredictionFactor {
  key: keyof typeof COMPLIANCE_PREDICTION_WEIGHTS;
  label: string;
  /** 0 (no concern) to 1 (maximum concern). */
  value: number;
  weight: number;
  contribution: number;
  note: string;
}

export interface CompliancePrediction {
  /** Likelihood (0 to 1) that the requirement is missed or becomes non-compliant at the next review. */
  probability: number;
  factors: PredictionFactor[];
  severity: RiskLevel | null;
}

const STATUS_CONCERN: Record<CompliancePredictionInput['status'], number> = {
  COMPLIANT: 0,
  UNDER_REVIEW: 0.2,
  NOT_APPLICABLE: 0,
  PARTIALLY_COMPLIANT: 0.6,
  NOT_ASSESSED: 0.7,
  NON_COMPLIANT: 1,
  EXPIRED: 1,
};

/**
 * A weighted sum of seven concerns, each scaled 0 to 1 (weights in COMPLIANCE_PREDICTION_WEIGHTS). The result is a
 * score, not a statistical probability: it ranks requirements by how likely they are to slip, and every factor is
 * returned so a person can see why. A review that is already submitted counts for less proximity concern, because the
 * work has been done and only the approval remains.
 */
export function predictComplianceRisk(input: CompliancePredictionInput): CompliancePrediction {
  const proximityRaw = input.daysToDue <= 0 ? 1 : clamp(1 - input.daysToDue / PROXIMITY_WINDOW_DAYS);
  const dueProximity = input.reviewSubmitted ? proximityRaw * 0.3 : proximityRaw;
  const approvalLag = input.averageApprovalDays === null ? 0 : clamp(input.averageApprovalDays / APPROVAL_LAG_BAD_DAYS);
  const evidenceExpiry = input.daysToEvidenceExpiry === null ? 0 : input.daysToEvidenceExpiry <= 0 ? 1 : clamp(1 - input.daysToEvidenceExpiry / PROXIMITY_WINDOW_DAYS);
  const values: Record<PredictionFactor['key'], { value: number; label: string; note: string }> = {
    dueProximity: { value: dueProximity, label: 'Review date', note: input.daysToDue <= 0 ? `Due ${Math.abs(Math.round(input.daysToDue))} day(s) ago` : `Due in ${Math.round(input.daysToDue)} day(s)` },
    lateReviewRate: { value: clamp(input.lateReviewRate), label: 'Past lateness', note: `${Math.round(input.lateReviewRate * 100)}% of recent reviews ran late` },
    approvalLag: { value: approvalLag, label: 'Approval wait', note: input.averageApprovalDays === null ? 'No approvals to measure' : `Approvals take ${round(input.averageApprovalDays, 1)} day(s) on average` },
    returnedRate: { value: clamp(input.returnedRate), label: 'Reviews sent back', note: `${Math.round(input.returnedRate * 100)}% of recent reviews were returned` },
    evidenceExpiry: { value: evidenceExpiry, label: 'Evidence expiry', note: input.daysToEvidenceExpiry === null ? 'No evidence expiry recorded' : input.daysToEvidenceExpiry <= 0 ? 'Evidence has expired' : `Evidence expires in ${Math.round(input.daysToEvidenceExpiry)} day(s)` },
    ownerLoad: { value: clamp(input.ownerOpenReviews / OWNER_LOAD_BAD), label: 'Owner workload', note: `${input.ownerOpenReviews} review(s) overdue or due soon for the owner` },
    currentStatus: { value: STATUS_CONCERN[input.status], label: 'Current status', note: `Currently ${input.status.toLowerCase().replace(/_/g, ' ')}` },
  };
  const factors = (Object.keys(values) as PredictionFactor['key'][]).map((key) => {
    const weight = COMPLIANCE_PREDICTION_WEIGHTS[key];
    return { key, label: values[key].label, value: round(values[key].value), weight, contribution: round(values[key].value * weight, 3), note: values[key].note };
  });
  const probability = round(factors.reduce((sum, factor) => sum + factor.contribution, 0));
  return { probability, factors, severity: severityForProbability(probability) };
}

export function severityForProbability(probability: number): RiskLevel | null {
  if (probability >= PREDICTION_CRITICAL) return 'CRITICAL';
  if (probability >= PREDICTION_HIGH) return 'HIGH';
  if (probability >= PREDICTION_THRESHOLD) return 'MEDIUM';
  return null;
}

/**
 * Share of review gaps longer than the schedule allows (the frequency plus a quarter of grace). Needs the dates of
 * past reviews, oldest or newest first.
 */
export function lateReviewRate(reviewDates: Date[], frequencyDays: number | null): number {
  if (!frequencyDays || reviewDates.length < 2) return 0;
  const sorted = [...reviewDates].sort((a, b) => a.getTime() - b.getTime());
  const allowed = frequencyDays * 1.25 * 86_400_000;
  let late = 0;
  for (let index = 1; index < sorted.length; index++) if (sorted[index].getTime() - sorted[index - 1].getTime() > allowed) late++;
  return late / (sorted.length - 1);
}

export const FREQUENCY_DAYS: Record<string, number | null> = { DAILY: 1, WEEKLY: 7, MONTHLY: 30, QUARTERLY: 91, ANNUALLY: 365, AD_HOC: null };
