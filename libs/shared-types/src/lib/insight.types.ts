import type { PermissionKey } from './permissions.types';
import type { RiskLevel } from './enums.types';

export const INSIGHT_KINDS = ['PREDICTED_NON_COMPLIANCE', 'RISK_SIGNAL', 'AUDIT_RECOMMENDATION', 'WORKFLOW_RECOMMENDATION', 'BENCHMARK', 'PORTFOLIO'] as const;
export type InsightKind = (typeof INSIGHT_KINDS)[number];

export const INSIGHT_STATUSES = ['NEW', 'ACKNOWLEDGED', 'ACTIONED', 'DISMISSED', 'RESOLVED'] as const;
export type InsightStatus = (typeof INSIGHT_STATUSES)[number];

/** Statuses where the insight still needs someone's attention. */
export const OPEN_INSIGHT_STATUSES: InsightStatus[] = ['NEW', 'ACKNOWLEDGED'];

/** A record an insight was worked out from, so the reader can check it. */
export interface InsightReference {
  type: string;
  id: string;
  reference: string;
  title: string;
  link: string;
}

/** A risk the system proposes. Nothing is created until a person accepts it. */
export interface DraftRisk {
  title: string;
  category: string;
  description: string;
  likelihood: number;
  impact: number;
}

/** A corrective action the system proposes. Nothing is created until a person accepts it. */
export interface DraftAction {
  title: string;
  description: string;
  priority: RiskLevel;
}

/** What an insight stores in its `evidence` column. */
export interface InsightEvidence {
  /** Who may see the insight: holders of this permission for the insight's home (organisation-wide when it has none). */
  requiredPermission: PermissionKey;
  references: InsightReference[];
  /** Plain figures behind the insight, for example { recent: 6, baseline: 2 }. */
  figures: Record<string, number | string>;
  draftRisk?: DraftRisk;
  draftAction?: DraftAction;
  /** For audit recommendations: where to schedule it. */
  scheduleAudit?: { templateId: string; careHomeId: string; templateName: string };
}

export interface InsightSummary {
  id: string;
  kind: InsightKind;
  title: string;
  summary: string;
  severity: RiskLevel;
  score: number | null;
  status: InsightStatus;
  careHomeId: string | null;
  careHomeName: string | null;
  generatedAt: string;
}

export interface InsightDetail extends InsightSummary {
  recommendation: string | null;
  references: InsightReference[];
  figures: Record<string, number | string>;
  draftRisk: DraftRisk | null;
  draftAction: DraftAction | null;
  scheduleAudit: { templateId: string; careHomeId: string; templateName: string } | null;
  actionedByName: string | null;
  actedAt: string | null;
  actionNotes: string | null;
  permissions: {
    canAcknowledge: boolean;
    canDismiss: boolean;
    canRaiseAction: boolean;
    canAddRisk: boolean;
  };
}

export interface InsightStats {
  newInsights: number;
  critical: number;
  high: number;
  predictedNonCompliance: number;
  riskSignals: number;
}

// ── benchmarking ────────────────────────────────────────────────────────────
export const BENCHMARK_METRICS = [
  'complianceScore',
  'overdueActions',
  'incidentRate',
  'auditPassRate',
  'complaintCount',
  'trainingCompliance',
  'acknowledgementCompletion',
  'maintenanceBacklog',
] as const;
export type BenchmarkMetricKey = (typeof BENCHMARK_METRICS)[number];

/** The raw measurements stored on a snapshot. A metric is null when the home has no data for it. */
export type BenchmarkMetrics = Record<BenchmarkMetricKey, number | null>;

export interface BenchmarkMetricRow {
  key: BenchmarkMetricKey;
  label: string;
  unit: string;
  higherIsBetter: boolean;
  value: number | null;
  peerMedian: number | null;
  /** 0 to 100: the share of peers this home is better than or equal to. 100 is best. */
  percentile: number | null;
  quartile: 1 | 2 | 3 | 4 | null;
  standing: 'STRENGTH' | 'WEAKNESS' | 'TYPICAL' | 'NO_DATA';
}

export interface BenchmarkHomeRow {
  careHomeId: string;
  /** The home's name, or "Home A" and so on for homes outside the viewer's scope. */
  label: string;
  isOwnHome: boolean;
  /** Mean percentile across the metrics with data. */
  overallPercentile: number | null;
  rank: number | null;
  metrics: BenchmarkMetricRow[];
}

export interface BenchmarkResponse {
  periodStart: string;
  periodEnd: string;
  peerCount: number;
  metric: BenchmarkMetricKey | null;
  homes: BenchmarkHomeRow[];
  strengths: string[];
  weaknesses: string[];
}

// ── portfolio ───────────────────────────────────────────────────────────────
export interface PortfolioHomeRow {
  careHomeId: string;
  careHomeName: string;
  healthScore: number;
  previousHealthScore: number | null;
  movement: number | null;
  rank: number;
  weakestArea: string | null;
}

export interface PortfolioIssue {
  title: string;
  summary: string;
  severity: RiskLevel;
  homeCount: number;
  insightId: string | null;
}

export interface PortfolioResponse {
  generatedAt: string;
  homes: PortfolioHomeRow[];
  emergingIssues: PortfolioIssue[];
  /** Mean health score across the homes the viewer can see, and its change since last month. */
  averageHealthScore: number;
  averageMovement: number | null;
}
