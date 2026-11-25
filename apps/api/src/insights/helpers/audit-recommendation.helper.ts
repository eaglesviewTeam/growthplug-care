import type { RiskLevel } from '@growthplug-care/shared-types';

const clamp = (value: number) => Math.min(1, Math.max(0, value));

export interface AuditRecommendationInput {
  daysSinceLastAudit: number;
  /** How often this audit is meant to be done. */
  frequencyDays: number;
  lastResult: 'PASS' | 'FAIL' | null;
  /** Incidents at the home in the last 30 days. */
  recentIncidents: number;
  /** Compliance requirements at the home that are not compliant. */
  complianceGaps: number;
  /** An audit of this kind is already scheduled or under way at the home. */
  hasOpenAudit: boolean;
}

export const AUDIT_RECOMMENDATION_WEIGHTS = { timeliness: 0.5, lastFailed: 0.2, incidents: 0.15, complianceGaps: 0.15 } as const;
export const AUDIT_RECOMMENDATION_THRESHOLD = 0.4;
/** An audit starts to count as due this many days before its frequency runs out. */
export const AUDIT_LEAD_DAYS = 14;

export interface AuditRecommendation {
  score: number;
  severity: RiskLevel | null;
  reasons: string[];
}

/**
 * Whether to suggest scheduling an audit now. Timeliness (how far past, or close to, its due interval) carries half the
 * score; a failed last result, recent incidents (5 or more is the maximum) and compliance gaps (10 or more) carry the
 * rest. Nothing is suggested when one is already scheduled.
 */
export function recommendAudit(input: AuditRecommendationInput): AuditRecommendation {
  if (input.hasOpenAudit) return { score: 0, severity: null, reasons: [] };
  const timeliness = clamp((input.daysSinceLastAudit - (input.frequencyDays - AUDIT_LEAD_DAYS)) / input.frequencyDays);
  const parts = {
    timeliness,
    lastFailed: input.lastResult === 'FAIL' ? 1 : 0,
    incidents: clamp(input.recentIncidents / 5),
    complianceGaps: clamp(input.complianceGaps / 10),
  };
  const score = Math.round(Object.entries(parts).reduce((sum, [key, value]) => sum + value * AUDIT_RECOMMENDATION_WEIGHTS[key as keyof typeof AUDIT_RECOMMENDATION_WEIGHTS], 0) * 100) / 100;
  const reasons: string[] = [];
  const overdueBy = input.daysSinceLastAudit - input.frequencyDays;
  if (overdueBy > 0) reasons.push(`it is ${Math.round(overdueBy)} day(s) past its ${input.frequencyDays}-day cycle`);
  else if (timeliness > 0) reasons.push(`it falls due within ${Math.max(0, Math.round(input.frequencyDays - input.daysSinceLastAudit))} day(s)`);
  if (input.lastResult === 'FAIL') reasons.push('the last audit was failed');
  if (input.recentIncidents > 0) reasons.push(`${input.recentIncidents} incident(s) in the last 30 days`);
  if (input.complianceGaps > 0) reasons.push(`${input.complianceGaps} compliance gap(s) at the home`);
  const severity: RiskLevel | null = score >= 0.7 ? 'HIGH' : score >= 0.55 ? 'MEDIUM' : score >= AUDIT_RECOMMENDATION_THRESHOLD ? 'LOW' : null;
  return { score, severity, reasons };
}
