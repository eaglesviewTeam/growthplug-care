import type { DashboardOverview, ManagementReportSection } from '@growthplug-care/shared-types';

/** Counts of things that happened in the period, null where the person may not see that module. */
export interface PeriodActivity {
  incidentsReported: number | null;
  complaintsReceived: number | null;
  actionsRaised: number | null;
  actionsClosed: number | null;
  auditsApproved: number | null;
}

export interface ReportFigureSource {
  overview: DashboardOverview;
  activity: PeriodActivity;
}

export interface BuiltReport {
  sections: ManagementReportSection[];
  references: Array<{ label: string; link: string }>;
}
