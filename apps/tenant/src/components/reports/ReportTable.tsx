import type { ReportColumn, ReportRow } from '@growthplug-care/shared-types';
import { DataTable } from '@growthplug-care/shared-ui';
import { formatCell } from './report-format';

interface ReportTableProps {
  columns: ReportColumn[];
  rows: ReportRow[];
  loading: boolean;
}

/** The table scrolls inside its own box, so a wide report never pushes the page sideways. */
export function ReportTable({ columns, rows, loading }: ReportTableProps) {
  return (
    <DataTable
      loading={loading}
      rows={rows}
      rowKey={(row) => JSON.stringify(row)}
      emptyTitle="No records match these filters"
      emptyHint="Try widening the dates or clearing a filter."
      columns={columns.map((column) => ({
        key: column.key,
        header: column.label,
        render: (row: ReportRow) => <span className={column.kind === 'number' || column.kind === 'percent' ? 'num' : undefined}>{formatCell(row[column.key] ?? null, column)}</span>,
      }))}
    />
  );
}
