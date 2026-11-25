import { BENCHMARK_METRICS, type BenchmarkMetrics } from '@growthplug-care/shared-types';
import { HEALTH_WEIGHTS } from '../constants/insight.constants';
import { healthScore, metricScore } from './health-score.helper';

const empty = (): BenchmarkMetrics => Object.fromEntries(BENCHMARK_METRICS.map((key) => [key, null])) as BenchmarkMetrics;

describe('healthScore', () => {
  it('has weights that add up to one', () => {
    expect(Object.values(HEALTH_WEIGHTS).reduce((a, b) => a + b, 0)).toBeCloseTo(1, 5);
  });
  it('scores percentages as they are and counts by points lost per unit', () => {
    expect(metricScore('complianceScore', 82)).toBe(82);
    expect(metricScore('overdueActions', 3)).toBe(70);
    expect(metricScore('overdueActions', 30)).toBe(0);
  });
  it('is null with no data', () => expect(healthScore(empty())).toBeNull());
  it('re-weights over the metrics that exist', () => {
    expect(healthScore({ ...empty(), complianceScore: 80 })?.score).toBe(80);
    expect(healthScore({ ...empty(), complianceScore: 100, trainingCompliance: 50 })?.score).toBe(Math.round((100 * 0.25 + 50 * 0.12) / 0.37));
  });
  it('names the weakest area', () => {
    const result = healthScore({ ...empty(), complianceScore: 90, overdueActions: 6, trainingCompliance: 95 });
    expect(result?.weakestArea).toBe('overdueActions');
  });
  it('gives a perfect home 100', () => {
    const perfect: BenchmarkMetrics = { complianceScore: 100, overdueActions: 0, incidentRate: 0, auditPassRate: 100, complaintCount: 0, trainingCompliance: 100, acknowledgementCompletion: 100, maintenanceBacklog: 0 };
    expect(healthScore(perfect)?.score).toBe(100);
  });
});
