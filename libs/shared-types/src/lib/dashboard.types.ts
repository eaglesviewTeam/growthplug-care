import type { AssetStats } from './asset.types';
import type { BusinessStats } from './business.types';
import type { CareStats } from './care.types';
import type { CateringStats } from './catering.types';
import type { ContinuityStats } from './continuity.types';
import type { HousekeepingStats } from './housekeeping.types';
import type { InsightStats } from './insight.types';
import type { MaintenanceStats } from './maintenance.types';
import type { ProcurementStats } from './procurement.types';
import type { ResidentStats } from './resident.types';
import type { TransportStats } from './transport.types';
import type { ComplaintStats } from './complaint.types';
import type { IncidentStats } from './incident.types';
import type { RiskStats } from './risk.types';
import type { SafeguardingStats } from './safeguarding.types';
import type { CorrectiveActionStatsSummary } from './corrective-action.types';
import type { ComplianceScore } from './compliance.types';
import type { AuditStatsSummary } from './audit.types';
import type { PersonSummary } from './organisation.types';
import type { RiskLevel } from './enums.types';

export interface DashboardFilters {
  regionId?: string;
  careHomeId?: string;
}

/** Policy acknowledgement progress across the homes the person may see. */
export interface DashboardPolicySummary {
  total: number;
  acknowledged: number;
  outstanding: number;
  /** Outstanding and past their due date. */
  overdue: number;
  /** Share acknowledged, 100 when nothing needs acknowledging. */
  completionPercent: number;
}

/** Mandatory training in date, across the people in the homes the person may see. */
export interface DashboardWorkforceSummary {
  peopleCount: number;
  requiredCount: number;
  inDateCount: number;
  /** Share of required training that is in date (compliant or expiring), 100 when nothing is required. */
  compliancePercent: number;
  expired: number;
  expiring: number;
  missing: number;
  /** People with at least one expired or missing course. */
  peopleOutstanding: number;
}

export interface DashboardTaskSummary {
  open: number;
  dueToday: number;
  overdue: number;
}

export interface DashboardUpcomingReview {
  assignmentId: string;
  requirementTitle: string;
  careHomeName: string;
  nextReviewDate: string;
  isOverdue: boolean;
}

export interface DashboardActivity {
  id: string;
  action: string;
  entityType: string;
  actorName: string | null;
  createdAt: string;
}

export interface HomeComparisonRow {
  careHomeId: string;
  careHomeName: string;
  regionName: string | null;
  score: number;
  applicable: number;
  overdueReviews: number;
}

/** Everything is computed on the server from live records. */
export interface DashboardOverview {
  generatedAt: string;
  scope: { label: string; careHomeCount: number };
  compliance: (ComplianceScore & {
    overdueReviews: number;
    awaitingApproval: number;
  }) | null;
  audits: AuditStatsSummary | null;
  actions: CorrectiveActionStatsSummary | null;
  incidents: IncidentStats | null;
  safeguarding: SafeguardingStats | null;
  risks: RiskStats | null;
  complaints: ComplaintStats | null;
  operations: OperationsDashboard;
  policies: DashboardPolicySummary | null;
  workforce: DashboardWorkforceSummary | null;
  tasks: DashboardTaskSummary;
  upcomingReviews: DashboardUpcomingReview[];
  recentActivity: DashboardActivity[];
  homes: HomeComparisonRow[];
  me: PersonSummary;
}

// ── Group management dashboard ───────────────────────────────────────────────

export interface GroupFilters {
  regionId?: string;
  careHomeId?: string;
  /** First day of the period, as YYYY-MM-DD. */
  from?: string;
  /** Last day of the period, as YYYY-MM-DD. */
  to?: string;
}

export const UNDERPERFORMANCE_CODES = ['LOW_COMPLIANCE', 'OVERDUE_ACTIONS', 'LOW_TRAINING', 'LOW_ACKNOWLEDGEMENT'] as const;
export type UnderperformanceCode = (typeof UNDERPERFORMANCE_CODES)[number];

export interface UnderperformanceReason {
  code: UnderperformanceCode;
  /** Plain-language reason, for example "Compliance is 62%, below the 70% expected". */
  message: string;
}

/**
 * One home or region in the comparison. A figure is null when the person has no
 * access to that module, so the table can hide the column rather than show a false zero.
 */
export interface GroupComparisonRow {
  /** 1 is the strongest performer. */
  rank: number;
  id: string;
  name: string;
  regionId: string | null;
  regionName: string | null;
  /** Homes in this row: always 1 for a home. */
  homeCount: number;
  complianceScore: number | null;
  complianceCompliant: number;
  complianceApplicable: number;
  overdueActions: number | null;
  openIncidents: number | null;
  highAndCriticalRisks: number | null;
  openComplaints: number | null;
  trainingCompliance: number | null;
  trainingRequired: number;
  trainingInDate: number;
  acknowledgementCompletion: number | null;
  acknowledgementsTotal: number;
  acknowledgementsDone: number;
  isUnderperforming: boolean;
  underperformanceReasons: UnderperformanceReason[];
}

export interface GroupMonth {
  /** YYYY-MM */
  key: string;
  /** Short label, for example "Mar 2026". */
  label: string;
}

export interface GroupSeries {
  key: string;
  label: string;
  /** One value per month; null where there is nothing to report. */
  values: Array<number | null>;
}

export interface GroupSeriesChart {
  months: GroupMonth[];
  series: GroupSeries[];
}

export interface GroupRecurringFailure {
  questionId: string;
  title: string;
  occurrences: number;
  auditCount: number;
  homeNames: string[];
  highestSeverity: RiskLevel;
  lastSeenAt: string;
}

export interface GroupOverdueHomeRow {
  careHomeId: string;
  careHomeName: string;
  total: number;
  /** Counts per age bucket, in the same order as `bucketLabels`. */
  buckets: number[];
}

export interface GroupOverdueAgeing {
  bucketLabels: string[];
  total: number;
  totals: number[];
  byHome: GroupOverdueHomeRow[];
}

export interface GroupImprovement {
  chart: GroupSeriesChart;
  raised: number;
  closed: number;
  /** Closed as a share of raised in the period; null when nothing was raised. */
  closureRate: number | null;
  openNow: number;
}

/** Which sections the person may see, so the page can explain a gap instead of showing nothing. */
export interface GroupSections {
  compliance: boolean;
  actions: boolean;
  incidents: boolean;
  risks: boolean;
  complaints: boolean;
  workforce: boolean;
  policies: boolean;
  audits: boolean;
}

export interface GroupDashboard {
  generatedAt: string;
  scope: { label: string; careHomeCount: number; regionCount: number };
  period: { from: string; to: string };
  sections: GroupSections;
  homes: GroupComparisonRow[];
  regions: GroupComparisonRow[];
  /** Compliance score at each month end: overall and per region. */
  complianceTrend: GroupSeriesChart | null;
  recurringFailures: GroupRecurringFailure[] | null;
  overdueActions: GroupOverdueAgeing | null;
  /** Incidents reported and complaints received per month. */
  incidentsAndComplaints: GroupSeriesChart | null;
  improvement: GroupImprovement | null;
}

/** Counts from the Phase 7 and 8 modules; each is null when the user may not see that module. */
export interface OperationsDashboard {
  residents: ResidentStats | null;
  care: CareStats | null;
  assets: AssetStats | null;
  maintenance: MaintenanceStats | null;
  housekeeping: HousekeepingStats | null;
  catering: CateringStats | null;
  procurement: ProcurementStats | null;
  continuity: ContinuityStats | null;
  transport: TransportStats | null;
  business: BusinessStats | null;
  insights: InsightStats | null;
}
