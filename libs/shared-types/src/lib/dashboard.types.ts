import type { ComplaintStats } from './complaint.types';
import type { IncidentStats } from './incident.types';
import type { RiskStats } from './risk.types';
import type { SafeguardingStats } from './safeguarding.types';
import type { CorrectiveActionStatsSummary } from './corrective-action.types';
import type { ComplianceScore } from './compliance.types';
import type { AuditStatsSummary } from './audit.types';
import type { PersonSummary } from './organisation.types';

export interface DashboardFilters {
  regionId?: string;
  careHomeId?: string;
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
  tasks: DashboardTaskSummary;
  upcomingReviews: DashboardUpcomingReview[];
  recentActivity: DashboardActivity[];
  homes: HomeComparisonRow[];
  me: PersonSummary;
}
