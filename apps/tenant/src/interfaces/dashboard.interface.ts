import type { GroupSeriesChart } from '@growthplug-care/shared-types';

export interface ChartProps {
  chart: GroupSeriesChart;
  /** Sentence read by screen readers and shown above the table alternative. */
  summary: string;
  /** What each value measures, for example "%" or "incidents". */
  unit: string;
  /** Fixed top of the value axis, for example 100 for percentages. */
  maximum?: number;
}

export interface ChartTooltipState {
  x: number;
  y: number;
  title: string;
  lines: Array<{ label: string; value: string; colourIndex: number }>;
}

export type ComparisonSortKey =
  | 'rank'
  | 'name'
  | 'complianceScore'
  | 'overdueActions'
  | 'openIncidents'
  | 'highAndCriticalRisks'
  | 'openComplaints'
  | 'trainingCompliance'
  | 'acknowledgementCompletion';

export type ComparisonView = 'homes' | 'regions';
