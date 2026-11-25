import { detectCluster, detectConcentration, detectRepeatedFailure, detectRise, draftRatingFor, severityByCount } from './signal-detection.helper';

describe('detectCluster', () => {
  it('does not fire below the minimum, even for a large ratio', () => {
    expect(detectCluster({ recent: 2, baselineTotal: 0, recentDays: 30, baselineDays: 90 }).triggered).toBe(false);
  });
  it('does not fire when the recent count matches the usual rate', () => {
    expect(detectCluster({ recent: 4, baselineTotal: 12, recentDays: 30, baselineDays: 90 }).triggered).toBe(false);
  });
  it('fires on a clear rise and grades it by size', () => {
    const medium = detectCluster({ recent: 3, baselineTotal: 5, recentDays: 30, baselineDays: 90 });
    expect(medium).toMatchObject({ triggered: true, severity: 'MEDIUM' });
    expect(detectCluster({ recent: 5, baselineTotal: 3, recentDays: 30, baselineDays: 90 }).severity).toBe('HIGH');
    expect(detectCluster({ recent: 8, baselineTotal: 3, recentDays: 30, baselineDays: 90 }).severity).toBe('CRITICAL');
  });
  it('treats a quiet history as an expected rate of half an event', () => {
    expect(detectCluster({ recent: 3, baselineTotal: 0, recentDays: 30, baselineDays: 90 }).expected).toBe(0.5);
  });
});

describe('other signals', () => {
  it('flags a question that fails in three or more different audits', () => {
    expect(detectRepeatedFailure({ failures: 3, distinctAudits: 2 }).triggered).toBe(false);
    expect(detectRepeatedFailure({ failures: 3, distinctAudits: 3 })).toEqual({ triggered: true, severity: 'MEDIUM' });
    expect(detectRepeatedFailure({ failures: 6, distinctAudits: 6 }).severity).toBe('CRITICAL');
  });
  it('flags a rise only when it is large enough in absolute and relative terms', () => {
    expect(detectRise({ current: 3, previous: 2 }).triggered).toBe(false);
    expect(detectRise({ current: 4, previous: 2 }).triggered).toBe(true);
    expect(detectRise({ current: 7, previous: 2 }).severity).toBe('HIGH');
  });
  it('flags concentrated lapsed training', () => {
    expect(detectConcentration({ affected: 2, total: 4 }).triggered).toBe(false);
    expect(detectConcentration({ affected: 3, total: 20 }).triggered).toBe(false);
    expect(detectConcentration({ affected: 5, total: 12 })).toMatchObject({ triggered: true, severity: 'MEDIUM' });
    expect(detectConcentration({ affected: 8, total: 12 }).severity).toBe('HIGH');
  });
  it('grades a backlog by count and suggests a draft rating', () => {
    expect(severityByCount(1, [2, 4, 8])).toBeNull();
    expect(severityByCount(4, [2, 4, 8])).toBe('HIGH');
    expect(draftRatingFor('CRITICAL')).toEqual({ likelihood: 4, impact: 5 });
  });
});
