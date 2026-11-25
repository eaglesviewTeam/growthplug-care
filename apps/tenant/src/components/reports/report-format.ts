import type { ReportCell, ReportColumn } from '@growthplug-care/shared-types';
import { formatDate, humanise } from '@growthplug-care/shared-ui';

const CODE_LIKE = /^[A-Z][A-Z_]+$/;

/** How a cell reads on screen: dates as dates, percentages with a sign, codes like IN_PROGRESS as words. */
export function formatCell(value: ReportCell, column: ReportColumn): string {
  if (value === null || value === undefined || value === '') return '—';
  if (column.kind === 'date' && typeof value === 'string') return formatDate(value);
  if (column.kind === 'percent' && typeof value === 'number') return `${value}%`;
  if (typeof value === 'string' && CODE_LIKE.test(value)) return humanise(value);
  return String(value);
}
