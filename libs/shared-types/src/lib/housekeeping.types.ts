import type { LinkedActionView } from './corrective-action.types';

/** What a person answers for each line of a cleaning check. */
export const CLEANING_RESULTS = ['PASS', 'FAIL', 'NA'] as const;
export type CleaningResult = (typeof CLEANING_RESULTS)[number];

/** A line on a checklist. A failed critical line fails the whole check whatever the score. */
export interface CleaningChecklistItem {
  id: string;
  label: string;
  critical: boolean;
}

/** A checklist line as stored on one check, with the answer once it is completed. */
export interface CleaningCheckResultItem extends CleaningChecklistItem {
  result: CleaningResult | null;
  note: string | null;
}

/** Where a check is in its life. OVERDUE is worked out from the date and never stored. */
export const CLEANING_CHECK_STATES = ['SCHEDULED', 'OVERDUE', 'COMPLETED', 'VERIFIED'] as const;
export type CleaningCheckState = (typeof CLEANING_CHECK_STATES)[number];

/** The extra filter that finds checks that did not pass. */
export const CLEANING_CHECK_FILTERS = [...CLEANING_CHECK_STATES, 'FAILED'] as const;

export interface CleaningScheduleView {
  id: string;
  careHomeId: string;
  careHomeName: string;
  area: string;
  title: string;
  frequencyDays: number;
  checklist: CleaningChecklistItem[];
  assigneeId: string | null;
  assigneeName: string | null;
  nextDueAt: string;
  isActive: boolean;
}

export interface CleaningCheckSummary {
  id: string;
  careHomeId: string;
  careHomeName: string;
  scheduleId: string | null;
  scheduleTitle: string | null;
  area: string;
  scheduledFor: string;
  state: CleaningCheckState;
  isSpotCheck: boolean;
  assigneeId: string | null;
  assigneeName: string | null;
  completedAt: string | null;
  completedByName: string | null;
  score: number | null;
  /** Null until the check is completed. */
  passed: boolean | null;
  verifiedAt: string | null;
}

export interface CleaningCheckDetail extends CleaningCheckSummary {
  results: CleaningCheckResultItem[];
  notes: string | null;
  verifiedByName: string | null;
  passMark: number;
  /** Corrective actions raised from this check. */
  actions: LinkedActionView[];
  permissions: { canComplete: boolean; canVerify: boolean; canRaiseAction: boolean };
}

export const OUTBREAK_TYPES = ['NOROVIRUS', 'COVID_19', 'INFLUENZA', 'SCABIES', 'C_DIFFICILE', 'OTHER'] as const;
export type OutbreakType = (typeof OUTBREAK_TYPES)[number];

export const OUTBREAK_TYPE_LABELS: Record<OutbreakType, string> = {
  NOROVIRUS: 'Norovirus (sickness and diarrhoea)',
  COVID_19: 'COVID-19',
  INFLUENZA: 'Influenza (flu)',
  SCABIES: 'Scabies',
  C_DIFFICILE: 'C. difficile',
  OTHER: 'Other infection',
};

export const OUTBREAK_STATUSES = ['SUSPECTED', 'CONFIRMED', 'CONTAINED', 'CLOSED'] as const;
export type OutbreakStatus = (typeof OUTBREAK_STATUSES)[number];

export const OUTBREAK_STATUS_LABELS: Record<OutbreakStatus, string> = {
  SUSPECTED: 'Suspected',
  CONFIRMED: 'Confirmed',
  CONTAINED: 'Contained',
  CLOSED: 'Closed',
};

/** Outbreaks that still need active management. */
export const ACTIVE_OUTBREAK_STATUSES: OutbreakStatus[] = ['SUSPECTED', 'CONFIRMED', 'CONTAINED'];

export interface IpcOutbreakSummary {
  id: string;
  reference: string;
  careHomeId: string;
  careHomeName: string;
  type: OutbreakType;
  status: OutbreakStatus;
  title: string;
  area: string | null;
  startedAt: string;
  /** Counts only. An outbreak never names or links the people affected. */
  residentsAffected: number;
  staffAffected: number;
  isolationInPlace: boolean;
  leadName: string | null;
  reportedToAuthorityAt: string | null;
  /** True once the outbreak is confirmed until the report to the authority is recorded. */
  authorityReportingExpected: boolean;
}

export interface IpcOutbreakDetail extends IpcOutbreakSummary {
  controlMeasures: string | null;
  authorityReference: string | null;
  leadId: string | null;
  containedAt: string | null;
  closedAt: string | null;
  closureNotes: string | null;
  lessonsLearned: string | null;
  /** The next steps this person may take from the current status. */
  permissions: { canEdit: boolean; canClose: boolean; nextStatuses: OutbreakStatus[] };
}

export interface IpcOutbreakCreated {
  id: string | null;
  reference: string;
}

export interface IpcAuditView {
  id: string;
  careHomeId: string;
  careHomeName: string;
  area: string;
  auditedAt: string;
  auditorName: string | null;
  handHygieneScore: number | null;
  ppeScore: number | null;
  environmentScore: number | null;
  overallScore: number | null;
  findings: string | null;
  nextDueAt: string | null;
  isOverdue: boolean;
}

export interface IpcTrendPoint {
  /** yyyy-mm */
  month: string;
  overall: number | null;
  handHygiene: number | null;
  ppe: number | null;
  environment: number | null;
  audits: number;
}

export interface IpcTrendSeries {
  careHomeId: string;
  careHomeName: string;
  points: IpcTrendPoint[];
}

export interface HousekeepingStats {
  checksDueToday: number;
  checksOverdue: number;
  failedThisMonth: number;
  activeOutbreaks: number;
  ipcAuditsOverdue: number;
}
