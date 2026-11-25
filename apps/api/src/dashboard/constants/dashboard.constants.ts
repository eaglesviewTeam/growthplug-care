/**
 * When a home is flagged as underperforming. A home is flagged when ANY rule below is broken:
 * - compliance score under 70% (only when something applies to it)
 * - more than 3 corrective actions overdue
 * - mandatory training under 80% in date (only when training is required)
 * - policy acknowledgement under 70% (only when something needs acknowledging)
 */
export const UNDERPERFORMANCE_THRESHOLDS = {
  minimumComplianceScore: 70,
  maximumOverdueActions: 3,
  minimumTrainingCompliance: 80,
  minimumAcknowledgementCompletion: 70,
} as const;

/** Days overdue that each ageing bucket starts at, in ascending order. */
export const AGEING_BUCKET_STARTS = [1, 8, 15, 31] as const;
export const AGEING_BUCKET_LABELS = ['1 to 7 days', '8 to 14 days', '15 to 30 days', 'Over 30 days'] as const;

/** The trend and monthly charts show at most this many months. */
export const MAXIMUM_CHART_MONTHS = 12;
export const DEFAULT_CHART_MONTHS = 6;

export const RECURRING_FAILURE_MINIMUM = 2;
export const RECURRING_FAILURE_LIMIT = 10;

/** Mirrors the built-in 5 x 5 band limits used when an organisation has no saved risk scoring model. */
export const DEFAULT_HIGH_RISK_FLOOR = 9;

export const DAY_MILLISECONDS = 86_400_000;
