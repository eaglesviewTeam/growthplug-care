import type { BenchmarkMetrics } from '@growthplug-care/shared-types';
import { anonymousLabel, benchmarkHomes, competitionRanks, median, percentileRank, quartileOf, standingFor, strengthsAndWeaknesses } from './benchmark.helper';

const metrics = (overrides: Partial<BenchmarkMetrics>): BenchmarkMetrics => ({ complianceScore: null, overdueActions: null, incidentRate: null, auditPassRate: null, complaintCount: null, trainingCompliance: null, acknowledgementCompletion: null, maintenanceBacklog: null, ...overrides });

describe('percentileRank', () => {
  it('is 100 for the best home and 0 for the worst when higher is better', () => {
    expect(percentileRank(90, [70, 80], true)).toBe(100);
    expect(percentileRank(70, [80, 90], true)).toBe(0);
  });
  it('reverses for lower-is-better metrics', () => {
    expect(percentileRank(1, [4, 6], false)).toBe(100);
    expect(percentileRank(6, [1, 4], false)).toBe(0);
  });
  it('counts ties as half and needs at least one peer', () => {
    expect(percentileRank(80, [80, 80], true)).toBe(50);
    expect(percentileRank(80, [], true)).toBeNull();
  });
});

describe('helpers', () => {
  it('takes medians and quartiles', () => {
    expect(median([3, 1, 2])).toBe(2);
    expect(median([1, 2, 3, 4])).toBe(2.5);
    expect(median([])).toBeNull();
    expect([quartileOf(80), quartileOf(60), quartileOf(30), quartileOf(10)]).toEqual([1, 2, 3, 4]);
    expect([standingFor(90), standingFor(50), standingFor(10), standingFor(null)]).toEqual(['STRENGTH', 'TYPICAL', 'WEAKNESS', 'NO_DATA']);
  });
  it('ranks with shared places for ties', () => {
    expect(competitionRanks([100, 90, 90, 70, null])).toEqual([1, 2, 2, 4, null]);
  });
  it('labels anonymous homes in order, past Z', () => {
    expect([anonymousLabel(0), anonymousLabel(1), anonymousLabel(25), anonymousLabel(26)]).toEqual(['Home A', 'Home B', 'Home Z', 'Home AA']);
  });
});

describe('benchmarkHomes', () => {
  const homes = [
    { careHomeId: 'a', metrics: metrics({ complianceScore: 95, overdueActions: 0, complaintCount: 0 }) },
    { careHomeId: 'b', metrics: metrics({ complianceScore: 80, overdueActions: 3, complaintCount: 2 }) },
    { careHomeId: 'c', metrics: metrics({ complianceScore: 60, overdueActions: 9, complaintCount: 5 }) },
  ];
  const rows = benchmarkHomes(homes, (id) => id.toUpperCase(), (id) => id === 'b');
  it('ranks the strongest home first', () => {
    expect(rows.map((row) => [row.careHomeId, row.rank])).toEqual([['a', 1], ['b', 2], ['c', 3]]);
  });
  it('compares each metric with the peer median and marks the viewer’s home', () => {
    const middle = rows.find((row) => row.careHomeId === 'b');
    expect(middle?.isOwnHome).toBe(true);
    expect(middle?.metrics.find((metric) => metric.key === 'complianceScore')).toMatchObject({ value: 80, peerMedian: 80, percentile: 50, standing: 'TYPICAL' });
    expect(rows.find((row) => row.careHomeId === 'a')?.metrics.find((metric) => metric.key === 'overdueActions')?.percentile).toBe(100);
  });
  it('names strengths and weaknesses', () => {
    const best = strengthsAndWeaknesses(rows[0]);
    expect(best.strengths.length).toBeGreaterThan(0);
    expect(best.weaknesses).toEqual([]);
    expect(strengthsAndWeaknesses(rows[2]).weaknesses.join(' ')).toContain('Compliance score');
  });
});
