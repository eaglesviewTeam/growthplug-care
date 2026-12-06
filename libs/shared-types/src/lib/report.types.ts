import type { Paginated } from './pagination.types';

export const REPORT_KEYS = [
  'compliance-status',
  'audit-performance',
  'audit-findings',
  'corrective-actions',
  'overdue-actions',
  'incident-register',
  'incident-trend',
  'risk-register',
  'complaints',
  'policy-acknowledgement',
  'workforce-training',
  'staff-rota',
  'attendance-register',
  'scheduled-actual-hours',
  'absence',
  'overtime',
  'unfilled-shifts',
  'staffing-coverage',
  'approved-timesheets',
  'workforce-cost',
  'home-comparison',
] as const;
export type ReportKey = (typeof REPORT_KEYS)[number];

export const REPORT_GROUPS = ['Compliance', 'Audits', 'Actions', 'Incidents and risk', 'Complaints', 'People', 'Schedules and timesheets', 'Group'] as const;
export type ReportGroup = (typeof REPORT_GROUPS)[number];

/** The filters a report can accept. Organisation is always the caller's own. */
export const REPORT_FILTER_KEYS = ['regionId', 'careHomeId', 'startDate', 'endDate', 'category', 'status', 'ownerId'] as const;
export type ReportFilterKey = (typeof REPORT_FILTER_KEYS)[number];

export const REPORT_EXPORT_FORMATS = ['csv', 'xlsx', 'pdf'] as const;
export type ReportExportFormat = (typeof REPORT_EXPORT_FORMATS)[number];

/** Most rows an export will contain; the file says so when it was cut short. */
export const REPORT_EXPORT_ROW_CAP = 50_000;

export type ReportColumnKind = 'text' | 'number' | 'date' | 'percent';

export interface ReportColumn {
  key: string;
  label: string;
  kind: ReportColumnKind;
}

export type ReportCell = string | number | null;
export type ReportRow = Record<string, ReportCell>;

export interface ReportSummaryItem {
  label: string;
  value: string | number;
}

/** What the catalogue says about a report. */
export interface ReportDefinitionView {
  key: ReportKey;
  title: string;
  description: string;
  group: ReportGroup;
  filters: ReportFilterKey[];
  /** What the date range is applied to, in words, for example "next review date". */
  dateBasis: string | null;
  /** Wording for the status filter, for example "Severity". */
  statusLabel: string | null;
  statusOptions: string[];
  categoryLabel: string | null;
  ownerLabel: string | null;
}

export type ReportFilters = Partial<Record<ReportFilterKey, string>>;

export interface ReportResult extends Paginated<ReportRow> {
  key: ReportKey;
  title: string;
  generatedAt: string;
  columns: ReportColumn[];
  summary: ReportSummaryItem[];
  filters: ReportFilters;
  /** Present when a note applies to the figures, for example "Open items are counted today". */
  note: string | null;
}
