import type { RiskLevel } from '@growthplug-care/shared-types';
import { CLUSTER_MINIMUM, CLUSTER_RATIO, REPEATED_FAILURE_THRESHOLD, TRAINING_CONCENTRATION_MINIMUM, TRAINING_CONCENTRATION_SHARE } from '../constants/insight.constants';

export interface SignalResult {
  triggered: boolean;
  severity: RiskLevel;
  /** How many times higher the recent count is than the usual rate. */
  ratio: number;
  expected: number;
}

/**
 * A cluster: the recent window holds clearly more events than the baseline suggests it should. The expected count is
 * the baseline's average rate scaled to the recent window, never below half an event, so one stray event in a quiet
 * home is not a cluster.
 */
export function detectCluster(input: { recent: number; baselineTotal: number; recentDays: number; baselineDays: number }): SignalResult {
  const expected = Math.max(0.5, (input.baselineTotal / input.baselineDays) * input.recentDays);
  const ratio = Math.round((input.recent / expected) * 100) / 100;
  const triggered = input.recent >= CLUSTER_MINIMUM && ratio >= CLUSTER_RATIO;
  let severity: RiskLevel = 'MEDIUM';
  if (ratio >= 4 && input.recent >= 6) severity = 'CRITICAL';
  else if (ratio >= 2.5 || input.recent >= 5) severity = 'HIGH';
  return { triggered, severity: triggered ? severity : 'LOW', ratio, expected: Math.round(expected * 100) / 100 };
}

/** The same question failed in several different audits. */
export function detectRepeatedFailure(input: { failures: number; distinctAudits: number }): { triggered: boolean; severity: RiskLevel } {
  const triggered = input.distinctAudits >= REPEATED_FAILURE_THRESHOLD && input.failures >= REPEATED_FAILURE_THRESHOLD;
  if (!triggered) return { triggered: false, severity: 'LOW' };
  if (input.distinctAudits >= 6) return { triggered, severity: 'CRITICAL' };
  if (input.distinctAudits >= 4) return { triggered, severity: 'HIGH' };
  return { triggered, severity: 'MEDIUM' };
}

/** A month-on-month rise: at least the minimum, at least 1.5 times last month, and at least two more. */
export function detectRise(input: { current: number; previous: number; minimum?: number }): { triggered: boolean; severity: RiskLevel } {
  const minimum = input.minimum ?? 3;
  const triggered = input.current >= minimum && input.current >= input.previous * 1.5 && input.current - input.previous >= 2;
  if (!triggered) return { triggered: false, severity: 'LOW' };
  return { triggered, severity: input.current >= input.previous * 3 && input.current >= 6 ? 'HIGH' : 'MEDIUM' };
}

/** Many people with lapsed training in the same home. */
export function detectConcentration(input: { affected: number; total: number }): { triggered: boolean; severity: RiskLevel; share: number } {
  const share = input.total ? input.affected / input.total : 0;
  const triggered = input.affected >= TRAINING_CONCENTRATION_MINIMUM && share >= TRAINING_CONCENTRATION_SHARE;
  return { triggered, severity: share >= 0.5 ? 'HIGH' : 'MEDIUM', share: Math.round(share * 100) / 100 };
}

/** A pile-up of overdue jobs: severity by count against three cut-offs [medium, high, critical]. */
export function severityByCount(count: number, cutOffs: [number, number, number]): RiskLevel | null {
  if (count >= cutOffs[2]) return 'CRITICAL';
  if (count >= cutOffs[1]) return 'HIGH';
  if (count >= cutOffs[0]) return 'MEDIUM';
  return null;
}

/** A starting suggestion for a draft risk. A person always adjusts it before it is saved. */
export function draftRatingFor(severity: RiskLevel): { likelihood: number; impact: number } {
  if (severity === 'CRITICAL') return { likelihood: 4, impact: 5 };
  if (severity === 'HIGH') return { likelihood: 4, impact: 4 };
  if (severity === 'MEDIUM') return { likelihood: 3, impact: 3 };
  return { likelihood: 2, impact: 2 };
}
