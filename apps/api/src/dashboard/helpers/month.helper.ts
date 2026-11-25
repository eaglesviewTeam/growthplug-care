import { DEFAULT_CHART_MONTHS, MAXIMUM_CHART_MONTHS } from '../constants/dashboard.constants';
import type { MonthWindow } from '../interfaces/group-dashboard.interface';

const MONTH_NAMES = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export const monthKey = (date: Date): string => `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, '0')}`;

const startOfMonth = (year: number, month: number) => new Date(Date.UTC(year, month, 1));
const endOfMonth = (year: number, month: number) => new Date(Date.UTC(year, month + 1, 1) - 1);

/** The period a group dashboard covers: the given dates, or the last six calendar months up to today. */
export function resolvePeriod(from: string | undefined, to: string | undefined, today: Date): { from: Date; to: Date } {
  const end = to ? new Date(`${to}T23:59:59.999Z`) : new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate(), 23, 59, 59, 999));
  const start = from ? new Date(`${from}T00:00:00.000Z`) : startOfMonth(end.getUTCFullYear(), end.getUTCMonth() - (DEFAULT_CHART_MONTHS - 1));
  return start <= end ? { from: start, to: end } : { from: end, to: start };
}

/**
 * Calendar months touched by the period, oldest first, at most twelve (the latest twelve).
 * The last window ends at the period end, so a trend point is "as at" that date.
 */
export function monthWindows(from: Date, to: Date): MonthWindow[] {
  const windows: MonthWindow[] = [];
  let year = from.getUTCFullYear();
  let month = from.getUTCMonth();
  while (year < to.getUTCFullYear() || (year === to.getUTCFullYear() && month <= to.getUTCMonth())) {
    const end = endOfMonth(year, month);
    windows.push({ key: monthKey(startOfMonth(year, month)), label: `${MONTH_NAMES[month]} ${year}`, start: startOfMonth(year, month), end: end > to ? to : end });
    month += 1;
    if (month > 11) {
      month = 0;
      year += 1;
    }
  }
  return windows.slice(-MAXIMUM_CHART_MONTHS);
}

/** How many of the dates fall in each month window. */
export function countByMonth(dates: Array<Date | null | undefined>, windows: MonthWindow[]): number[] {
  const counts = new Map(windows.map((window) => [window.key, 0]));
  for (const date of dates) {
    if (!date) continue;
    const key = monthKey(date);
    if (counts.has(key)) counts.set(key, (counts.get(key) ?? 0) + 1);
  }
  return windows.map((window) => counts.get(window.key) ?? 0);
}
