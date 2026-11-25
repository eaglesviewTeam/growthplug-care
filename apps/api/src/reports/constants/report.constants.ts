export const REPORT_ENTITY = 'Report';
export const REPORT_PAGE_SIZE = 25;
export const REPORT_AUDIT_ACTION = 'report.exported';

/** Months shown by the trend report when no date range is given. */
export const TREND_DEFAULT_MONTHS = 12;

export const EXPORT_CONTENT_TYPES = {
  csv: 'text/csv; charset=utf-8',
  xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  pdf: 'application/pdf',
} as const;

export const TRUNCATION_NOTE = (cap: number) => `Only the first ${cap.toLocaleString('en-GB')} rows are included. Narrow the filters to see the rest.`;
