import type { BenchmarkHomeRow, BenchmarkMetricKey } from '@growthplug-care/shared-types';

/** A bar in the benchmark chart: one home, one number. */
export interface BenchmarkBar {
  label: string;
  value: number;
  isOwnHome: boolean;
  rank: number | null;
}

export interface BenchmarkChartProps {
  homes: BenchmarkHomeRow[];
  metric: BenchmarkMetricKey | null;
}

export type InsightDialogMode = 'dismiss' | 'action' | 'risk';
