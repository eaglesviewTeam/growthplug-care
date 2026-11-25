import { AUDIT_RECOMMENDATION_WEIGHTS, recommendAudit } from './audit-recommendation.helper';

const base = { daysSinceLastAudit: 30, frequencyDays: 90, lastResult: 'PASS' as const, recentIncidents: 0, complianceGaps: 0, hasOpenAudit: false };

describe('recommendAudit', () => {
  it('has weights that add up to one', () => {
    expect(Object.values(AUDIT_RECOMMENDATION_WEIGHTS).reduce((a, b) => a + b, 0)).toBeCloseTo(1, 5);
  });
  it('recommends nothing for a recent, passed audit', () => expect(recommendAudit(base).severity).toBeNull());
  it('recommends nothing when one is already scheduled, however overdue', () => {
    expect(recommendAudit({ ...base, daysSinceLastAudit: 400, hasOpenAudit: true })).toEqual({ score: 0, severity: null, reasons: [] });
  });
  it('recommends an overdue audit and says by how much', () => {
    const result = recommendAudit({ ...base, daysSinceLastAudit: 200 });
    expect(result.severity).not.toBeNull();
    expect(result.reasons[0]).toContain('110 day(s) past');
  });
  it('raises urgency for a failed last result, incidents and gaps', () => {
    const calm = recommendAudit({ ...base, daysSinceLastAudit: 120 });
    const busy = recommendAudit({ ...base, daysSinceLastAudit: 120, lastResult: 'FAIL', recentIncidents: 5, complianceGaps: 10 });
    expect(busy.score).toBeGreaterThan(calm.score);
    expect(busy.severity).toBe('HIGH');
    expect(busy.reasons.join(' ')).toContain('last audit was failed');
  });
  it('counts an audit as due a fortnight before its cycle ends', () => {
    expect(recommendAudit({ ...base, daysSinceLastAudit: 80 }).reasons[0]).toContain('falls due within 10 day');
  });
});
