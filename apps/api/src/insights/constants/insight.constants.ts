import type { BenchmarkMetricKey, PermissionKey, RiskLevel } from '@growthplug-care/shared-types';

export const INSIGHT_ENTITY = 'Insight';
export const DAY_MS = 86_400_000;

/** Every permission an insight can require. Reading is filtered on this list, so a new source must be added here. */
export const INSIGHT_PERMISSION_KEYS: PermissionKey[] = [
  'compliance:view',
  'audit:view',
  'correctiveAction:view',
  'incident:view',
  'complaint:view',
  'workforce:view',
  'document:view',
  'maintenance:view',
  'housekeeping:view',
  'catering:view',
  'safeguarding:view',
  'dashboard:view',
];

export const SEVERITY_ORDER: Record<RiskLevel, number> = { LOW: 0, MEDIUM: 1, HIGH: 2, CRITICAL: 3 };

// ── predictive compliance ────────────────────────────────────────────────────
/** Share of the weight each factor carries in the "likely to be missed" score. They add up to 1. */
export const COMPLIANCE_PREDICTION_WEIGHTS = {
  dueProximity: 0.3,
  lateReviewRate: 0.2,
  approvalLag: 0.1,
  returnedRate: 0.1,
  evidenceExpiry: 0.1,
  ownerLoad: 0.1,
  currentStatus: 0.1,
} as const;

/** Slippage weights for corrective actions and audits. They add up to 1. */
export const SLIPPAGE_WEIGHTS = { dueProximity: 0.35, behindPlan: 0.3, unowned: 0.15, ownerLoad: 0.1, priority: 0.1 } as const;

/** A prediction becomes an insight at or above this probability. */
export const PREDICTION_THRESHOLD = 0.5;
export const PREDICTION_HIGH = 0.65;
export const PREDICTION_CRITICAL = 0.8;
export const PROXIMITY_WINDOW_DAYS = 30;
export const APPROVAL_LAG_BAD_DAYS = 7;
export const OWNER_LOAD_BAD = 8;
export const MAX_PREDICTIONS_PER_KIND = 40;

// ── risk signals ────────────────────────────────────────────────────────────
export const SIGNAL_RECENT_DAYS = 30;
export const SIGNAL_BASELINE_DAYS = 90;
export const CLUSTER_MINIMUM = 3;
export const CLUSTER_RATIO = 1.8;
export const REPEATED_FAILURE_THRESHOLD = 3;
export const TRAINING_CONCENTRATION_SHARE = 0.25;
export const TRAINING_CONCENTRATION_MINIMUM = 3;

// ── audit recommendations / workflow ───────────────────────────────────────
export const AUDIT_FREQUENCY_DAYS_DEFAULT = 90;
export const STUCK_APPROVAL_DAYS = 7;
export const REVIEWER_BACKLOG_LIMIT = 6;
export const LOW_ACKNOWLEDGEMENT_PERCENT = 60;
export const REPEATED_REASSIGN_LIMIT = 3;
export const RECURRING_OVERDUE_LIMIT = 4;

// ── benchmarking and health ────────────────────────────────────────────────
export const BENCHMARK_METRIC_DEFINITIONS: Record<BenchmarkMetricKey, { label: string; unit: string; higherIsBetter: boolean }> = {
  complianceScore: { label: 'Compliance score', unit: '%', higherIsBetter: true },
  overdueActions: { label: 'Overdue actions', unit: '', higherIsBetter: false },
  incidentRate: { label: 'Incidents', unit: 'per 1,000 bed days (count when occupancy is not recorded)', higherIsBetter: false },
  auditPassRate: { label: 'Audit pass rate', unit: '%', higherIsBetter: true },
  complaintCount: { label: 'Complaints in the month', unit: '', higherIsBetter: false },
  trainingCompliance: { label: 'Training in date', unit: '%', higherIsBetter: true },
  acknowledgementCompletion: { label: 'Policies acknowledged', unit: '%', higherIsBetter: true },
  maintenanceBacklog: { label: 'Overdue maintenance jobs', unit: '', higherIsBetter: false },
};

/** How much each metric counts toward a home's health score. They add up to 1; missing metrics are left out and the rest re-weighted. */
export const HEALTH_WEIGHTS: Record<BenchmarkMetricKey, number> = {
  complianceScore: 0.25,
  overdueActions: 0.15,
  auditPassRate: 0.15,
  trainingCompliance: 0.12,
  incidentRate: 0.1,
  acknowledgementCompletion: 0.08,
  complaintCount: 0.08,
  maintenanceBacklog: 0.07,
};

/** Points lost per unit for the "lower is better" metrics when turning them into a 0 to 100 score. */
export const HEALTH_PENALTY_PER_UNIT: Partial<Record<BenchmarkMetricKey, number>> = {
  overdueActions: 10,
  incidentRate: 5,
  complaintCount: 12,
  maintenanceBacklog: 10,
};

export const STRENGTH_PERCENTILE = 75;
export const WEAKNESS_PERCENTILE = 25;
export const MIN_PEERS_FOR_BENCHMARK = 2;
export const HEALTH_DROP_ALERT = 10;
export const BED_DAYS_PER_BLOCK = 1000;
