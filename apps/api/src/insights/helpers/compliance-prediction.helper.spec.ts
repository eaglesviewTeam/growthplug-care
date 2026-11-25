import { COMPLIANCE_PREDICTION_WEIGHTS } from '../constants/insight.constants';
import { lateReviewRate, predictComplianceRisk, severityForProbability, type CompliancePredictionInput } from './compliance-prediction.helper';

const calm: CompliancePredictionInput = { daysToDue: 60, lateReviewRate: 0, averageApprovalDays: 1, returnedRate: 0, daysToEvidenceExpiry: null, ownerOpenReviews: 0, status: 'COMPLIANT', reviewSubmitted: false };

describe('predictComplianceRisk', () => {
  it('has weights that add up to one', () => {
    expect(Object.values(COMPLIANCE_PREDICTION_WEIGHTS).reduce((a, b) => a + b, 0)).toBeCloseTo(1, 5);
  });
  it('gives a calm requirement a low score with no severity', () => {
    const result = predictComplianceRisk(calm);
    expect(result.probability).toBeLessThan(0.1);
    expect(result.severity).toBeNull();
  });
  it('scores a late, struggling requirement as critical', () => {
    const result = predictComplianceRisk({ daysToDue: -5, lateReviewRate: 1, averageApprovalDays: 14, returnedRate: 1, daysToEvidenceExpiry: -2, ownerOpenReviews: 12, status: 'NON_COMPLIANT', reviewSubmitted: false });
    expect(result.probability).toBe(1);
    expect(result.severity).toBe('CRITICAL');
  });
  it('lowers the concern when a review is already waiting for approval', () => {
    const base = { ...calm, daysToDue: 2, lateReviewRate: 0.5, returnedRate: 0.5 };
    expect(predictComplianceRisk({ ...base, reviewSubmitted: true }).probability).toBeLessThan(predictComplianceRisk(base).probability);
  });
  it('explains every factor, with contributions that add up to the score', () => {
    const result = predictComplianceRisk({ ...calm, daysToDue: 3, lateReviewRate: 0.4 });
    expect(result.factors).toHaveLength(7);
    expect(result.factors.reduce((sum, factor) => sum + factor.contribution, 0)).toBeCloseTo(result.probability, 1);
    expect(result.factors.find((factor) => factor.key === 'dueProximity')?.note).toContain('Due in 3');
  });
  it('maps probability to severity at the documented cut-offs', () => {
    expect(severityForProbability(0.49)).toBeNull();
    expect(severityForProbability(0.5)).toBe('MEDIUM');
    expect(severityForProbability(0.65)).toBe('HIGH');
    expect(severityForProbability(0.8)).toBe('CRITICAL');
  });
});

describe('lateReviewRate', () => {
  const d = (value: string) => new Date(value);
  it('is zero without enough history or a schedule', () => {
    expect(lateReviewRate([d('2026-01-01')], 30)).toBe(0);
    expect(lateReviewRate([d('2026-01-01'), d('2026-03-01')], null)).toBe(0);
  });
  it('counts gaps longer than the frequency plus a quarter', () => {
    // gaps: 30 days (fine), 60 days (late) on a 30-day schedule
    expect(lateReviewRate([d('2026-03-31'), d('2026-01-01'), d('2026-01-31')], 30)).toBe(0.5);
  });
});
