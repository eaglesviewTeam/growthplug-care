import type { PermissionKey, ReportColumn, ReportDefinitionView, ReportFilters, ReportRow, ReportSummaryItem, RequestUser } from '@growthplug-care/shared-types';

/** A care home the user may report on, with its region for grouping. */
export interface ReportHome {
  id: string;
  name: string;
  regionId: string | null;
  regionName: string | null;
}

export interface ReportDateRange {
  gte?: Date;
  /** Exclusive: the day after the chosen end date. */
  lt?: Date;
}

/** Everything a report query needs, already narrowed to what the caller may see. */
export interface ReportContext {
  user: RequestUser;
  organisationId: string;
  homes: ReportHome[];
  homeIds: string[];
  filters: ReportFilters;
  range: ReportDateRange | null;
  today: Date;
}

export interface ReportPageWindow {
  skip: number;
  take: number;
}

export interface ReportOutput {
  rows: ReportRow[];
  total: number;
  summary: ReportSummaryItem[];
  note?: string | null;
}

export interface ReportDefinition extends ReportDefinitionView {
  /** Held for each home the report covers; the report only ever shows those homes. */
  permission: PermissionKey;
  columns: ReportColumn[];
  run(context: ReportContext, window: ReportPageWindow): Promise<ReportOutput>;
  categories?(context: ReportContext): Promise<string[]>;
}
