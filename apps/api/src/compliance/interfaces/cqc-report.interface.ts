import type { CqcOverview, CqcPerformanceResult } from '@growthplug-care/shared-types';

/** Everything the CQC report PDF is drawn from. */
export interface CqcReportModel {
  organisationName: string;
  /** The care home the report covers, or "All care homes". */
  scopeName: string;
  generatedAt: Date;
  overview: CqcOverview;
  indicative: CqcPerformanceResult;
}

/** One cell of a report table: plain text, a coloured rating badge, or a progress bar with a label. */
export type CqcReportCell =
  | { text: string; bold?: boolean; muted?: boolean }
  | { badge: string; colour: string }
  | { bar: number; colour: string; label: string };

export interface CqcReportColumn<Row> {
  header: string;
  /** Share of the table width, all columns adding up to 1. */
  share: number;
  cell: (row: Row) => CqcReportCell;
}

export interface CqcReportTile {
  label: string;
  value: string;
  colour?: string;
}
