import { computeComplianceScore } from './compliance-score.helper';

describe('computeComplianceScore', () => {
  it('excludes not-applicable requirements from the denominator', () => {
    const result = computeComplianceScore({ COMPLIANT: 8, NON_COMPLIANT: 2, NOT_APPLICABLE: 5 });
    expect(result.applicable).toBe(10);
    expect(result.score).toBe(80);
  });

  it('counts unassessed requirements against the score', () => {
    const result = computeComplianceScore({ COMPLIANT: 5, NOT_ASSESSED: 5 });
    expect(result.score).toBe(50);
    expect(result.breakdown.NOT_ASSESSED).toBe(5);
  });

  it('returns zero rather than dividing by zero', () => {
    expect(computeComplianceScore({}).score).toBe(0);
    expect(computeComplianceScore({ NOT_APPLICABLE: 3 }).applicable).toBe(0);
  });

  it('does not treat partial compliance as compliant', () => {
    expect(computeComplianceScore({ PARTIALLY_COMPLIANT: 4 }).score).toBe(0);
  });
});
