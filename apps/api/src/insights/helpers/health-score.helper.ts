import { BENCHMARK_METRICS, type BenchmarkMetricKey, type BenchmarkMetrics } from '@growthplug-care/shared-types';
import { BENCHMARK_METRIC_DEFINITIONS, HEALTH_PENALTY_PER_UNIT, HEALTH_WEIGHTS } from '../constants/insight.constants';

/** One metric turned into 0 (worst) to 100 (best). Percentages pass through; counts lose points per unit (HEALTH_PENALTY_PER_UNIT). */
export function metricScore(key: BenchmarkMetricKey, value: number): number {
  if (BENCHMARK_METRIC_DEFINITIONS[key].higherIsBetter) return Math.min(100, Math.max(0, value));
  return Math.min(100, Math.max(0, 100 - value * (HEALTH_PENALTY_PER_UNIT[key] ?? 10)));
}

/**
 * A home's overall health, 0 to 100: the weighted mean of its metric scores (weights in HEALTH_WEIGHTS). A metric the
 * home has no data for is left out and the others share its weight, so a missing figure never drags a score down or
 * props it up. Returns null when there is no data at all.
 */
export function healthScore(metrics: BenchmarkMetrics): { score: number; weakestArea: BenchmarkMetricKey } | null {
  let weighted = 0;
  let weights = 0;
  let weakest: { key: BenchmarkMetricKey; score: number } | null = null;
  for (const key of BENCHMARK_METRICS) {
    const value = metrics[key];
    if (value === null || value === undefined) continue;
    const score = metricScore(key, value);
    weighted += score * HEALTH_WEIGHTS[key];
    weights += HEALTH_WEIGHTS[key];
    if (!weakest || score < weakest.score) weakest = { key, score };
  }
  if (!weights || !weakest) return null;
  return { score: Math.round(weighted / weights), weakestArea: weakest.key };
}
