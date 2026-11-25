import { bucketIpcTrend, overallScore } from './ipc-trend.helper';

const audit = (date: string, hand: number | null, ppe: number | null, environment: number | null) => ({
  auditedAt: new Date(date),
  handHygieneScore: hand,
  ppeScore: ppe,
  environmentScore: environment,
  overallScore: overallScore([hand, ppe, environment]),
});

describe('overallScore', () => {
  it('averages the scores that were given', () => {
    expect(overallScore([90, 80, 70])).toBe(80);
    expect(overallScore([90, null, undefined])).toBe(90);
    expect(overallScore([null, null])).toBeNull();
  });
});

describe('bucketIpcTrend', () => {
  const now = new Date('2026-11-25T10:00:00Z');
  it('returns one point per month, oldest first, including empty months', () => {
    const points = bucketIpcTrend([audit('2026-11-02', 90, 80, 100), audit('2026-09-10', 70, 70, 70)], 3, now);
    expect(points.map((point) => point.month)).toEqual(['2026-09', '2026-10', '2026-11']);
    expect(points[0].overall).toBe(70);
    expect(points[1]).toMatchObject({ overall: null, audits: 0 });
    expect(points[2]).toMatchObject({ overall: 90, handHygiene: 90, ppe: 80, environment: 100, audits: 1 });
  });
  it('averages several audits in a month', () => {
    const points = bucketIpcTrend([audit('2026-11-02', 100, null, null), audit('2026-11-20', 80, null, null)], 1, now);
    expect(points[0].handHygiene).toBe(90);
    expect(points[0].audits).toBe(2);
  });
  it('crosses a year boundary', () => {
    expect(bucketIpcTrend([], 3, new Date('2026-01-15T00:00:00Z')).map((point) => point.month)).toEqual(['2025-11', '2025-12', '2026-01']);
  });
});
