import type { ComplianceStatus } from '@growthplug-care/shared-types';

/** Plain figures for one home before ranking, as gathered from the database. */
export interface HomeFigures {
  id: string;
  name: string;
  regionId: string | null;
  regionName: string | null;
  complianceCompliant: number;
  complianceApplicable: number;
  overdueActions: number | null;
  openIncidents: number | null;
  highAndCriticalRisks: number | null;
  openComplaints: number | null;
  trainingRequired: number;
  trainingInDate: number;
  /** False when the person cannot see workforce data, so the figure is hidden rather than shown as 100. */
  hasWorkforce: boolean;
  acknowledgementsTotal: number;
  acknowledgementsDone: number;
  hasPolicies: boolean;
  hasCompliance: boolean;
}

export interface TrendAssignment {
  id: string;
  careHomeId: string;
  createdAt: Date;
  currentStatus: ComplianceStatus;
}

export interface TrendReview {
  assignmentId: string;
  approvedAt: Date;
  newStatus: ComplianceStatus;
}

export interface MonthWindow {
  key: string;
  label: string;
  start: Date;
  end: Date;
}

export interface FindingRow {
  questionId: string;
  title: string;
  auditId: string;
  careHomeId: string;
  severity: 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';
  createdAt: Date;
}
