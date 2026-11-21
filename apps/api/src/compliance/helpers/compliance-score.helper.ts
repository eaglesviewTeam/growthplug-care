import { COMPLIANCE_STATUSES, type ComplianceScore, type ComplianceStatus, type ComplianceStatusBreakdown } from '@growthplug-care/shared-types';

export function emptyBreakdown(): ComplianceStatusBreakdown {
  return Object.fromEntries(COMPLIANCE_STATUSES.map((status) => [status, 0])) as ComplianceStatusBreakdown;
}

/**
 * Compliant requirements as a share of those that apply. Not-applicable items are
 * left out; unassessed, expired and under-review items count against the score, so
 * a favourable number can never hide work that has not been assessed.
 */
export function computeComplianceScore(counts: Partial<Record<ComplianceStatus, number>>): ComplianceScore {
  const breakdown = { ...emptyBreakdown(), ...counts };
  const applicable = COMPLIANCE_STATUSES.filter((status) => status !== 'NOT_APPLICABLE').reduce((sum, status) => sum + breakdown[status], 0);
  const score = applicable === 0 ? 0 : Math.round((breakdown.COMPLIANT / applicable) * 100);
  return { score, applicable, breakdown };
}
