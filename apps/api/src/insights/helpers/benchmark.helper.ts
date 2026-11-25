import type { BenchmarkHomeRow, BenchmarkMetricKey, BenchmarkMetricRow, BenchmarkMetrics } from '@growthplug-care/shared-types';
import { BENCHMARK_METRICS } from '@growthplug-care/shared-types';
import { BENCHMARK_METRIC_DEFINITIONS, STRENGTH_PERCENTILE, WEAKNESS_PERCENTILE } from '../constants/insight.constants';

export function median(values: number[]): number | null {
  if (!values.length) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[middle] : Math.round(((sorted[middle - 1] + sorted[middle]) / 2) * 100) / 100;
}

/**
 * Where a home stands among its peers, 0 (worst) to 100 (best). Each peer that is strictly worse counts one, each tie
 * counts half. Needs at least one peer; otherwise there is nothing to compare with.
 */
export function percentileRank(value: number, peerValues: number[], higherIsBetter: boolean): number | null {
  if (!peerValues.length) return null;
  let score = 0;
  for (const peer of peerValues) {
    if (peer === value) score += 0.5;
    else if (higherIsBetter ? peer < value : peer > value) score += 1;
  }
  return Math.round((score / peerValues.length) * 100);
}

/** 1 is the best quarter of homes, 4 the weakest. */
export function quartileOf(percentile: number): 1 | 2 | 3 | 4 {
  if (percentile >= 75) return 1;
  if (percentile >= 50) return 2;
  if (percentile >= 25) return 3;
  return 4;
}

export function standingFor(percentile: number | null): BenchmarkMetricRow['standing'] {
  if (percentile === null) return 'NO_DATA';
  if (percentile >= STRENGTH_PERCENTILE) return 'STRENGTH';
  if (percentile <= WEAKNESS_PERCENTILE) return 'WEAKNESS';
  return 'TYPICAL';
}

/** Ranking with ties sharing a place: 100, 90, 90, 70 gives 1, 2, 2, 4. Homes with no score are not ranked. */
export function competitionRanks(scores: Array<number | null>): Array<number | null> {
  return scores.map((score) => (score === null ? null : 1 + scores.filter((other) => other !== null && other > score).length));
}

/** "Home A", "Home B", ... for homes the viewer is not allowed to see by name. */
export function anonymousLabel(index: number): string {
  let label = '';
  let remaining = index;
  do {
    label = String.fromCharCode(65 + (remaining % 26)) + label;
    remaining = Math.floor(remaining / 26) - 1;
  } while (remaining >= 0);
  return `Home ${label}`;
}

export interface BenchmarkInputHome {
  careHomeId: string;
  metrics: BenchmarkMetrics;
}

/** Works out every home's rows. The peer group is every home with a snapshot, whatever the viewer can see. */
export function benchmarkHomes(homes: BenchmarkInputHome[], label: (careHomeId: string, index: number) => string, isOwn: (careHomeId: string) => boolean): BenchmarkHomeRow[] {
  const medians = {} as Record<BenchmarkMetricKey, number | null>;
  for (const key of BENCHMARK_METRICS) medians[key] = median(homes.map((home) => home.metrics[key]).filter((value): value is number => value !== null));

  const rows = homes.map((home, index): BenchmarkHomeRow => {
    const metrics = BENCHMARK_METRICS.map((key): BenchmarkMetricRow => {
      const definition = BENCHMARK_METRIC_DEFINITIONS[key];
      const value = home.metrics[key];
      const peers = homes.filter((other) => other.careHomeId !== home.careHomeId).map((other) => other.metrics[key]).filter((entry): entry is number => entry !== null);
      const percentile = value === null ? null : percentileRank(value, peers, definition.higherIsBetter);
      return { key, label: definition.label, unit: definition.unit, higherIsBetter: definition.higherIsBetter, value, peerMedian: medians[key], percentile, quartile: percentile === null ? null : quartileOf(percentile), standing: standingFor(percentile) };
    });
    const known = metrics.map((metric) => metric.percentile).filter((percentile): percentile is number => percentile !== null);
    const overall = known.length ? Math.round(known.reduce((sum, percentile) => sum + percentile, 0) / known.length) : null;
    return { careHomeId: home.careHomeId, label: label(home.careHomeId, index), isOwnHome: isOwn(home.careHomeId), overallPercentile: overall, rank: null, metrics };
  });
  const ranks = competitionRanks(rows.map((row) => row.overallPercentile));
  return rows.map((row, index) => ({ ...row, rank: ranks[index] })).sort((a, b) => (a.rank ?? 99) - (b.rank ?? 99));
}

/** Plain sentences naming a home's best and weakest areas. */
export function strengthsAndWeaknesses(row: BenchmarkHomeRow): { strengths: string[]; weaknesses: string[] } {
  return {
    strengths: row.metrics.filter((metric) => metric.standing === 'STRENGTH').map((metric) => `${metric.label}: better than ${metric.percentile}% of homes`),
    weaknesses: row.metrics.filter((metric) => metric.standing === 'WEAKNESS').map((metric) => `${metric.label}: only better than ${metric.percentile}% of homes`),
  };
}
