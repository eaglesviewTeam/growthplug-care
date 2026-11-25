import { FINANCIAL_YEAR_START_MONTH } from '@growthplug-care/shared-types';
import { MINIMUM_FORECAST_DAYS } from '../constants/business.constants';

const DAY = 86_400_000;

/** The financial year a date falls in, named for the year it starts in (April to March). */
export function financialYearOf(date: Date): number {
  const month = date.getUTCMonth() + 1;
  return month >= FINANCIAL_YEAR_START_MONTH ? date.getUTCFullYear() : date.getUTCFullYear() - 1;
}

/** The first day of the year and the day after its last day. */
export function financialYearRange(year: number): { start: Date; end: Date } {
  return { start: new Date(Date.UTC(year, FINANCIAL_YEAR_START_MONTH - 1, 1)), end: new Date(Date.UTC(year + 1, FINANCIAL_YEAR_START_MONTH - 1, 1)) };
}

export function financialYearLabel(year: number): string {
  return `April ${year} to March ${year + 1}`;
}

/** The first day and the day after the last day of one month of a financial year (1 to 12, calendar month). */
export function monthRangeInYear(year: number, month: number): { start: Date; end: Date } {
  const calendarYear = month >= FINANCIAL_YEAR_START_MONTH ? year : year + 1;
  return { start: new Date(Date.UTC(calendarYear, month - 1, 1)), end: new Date(Date.UTC(calendarYear, month, 1)) };
}

/**
 * Where spend is heading by year end if it carries on at the same daily rate. Only meaningful during the
 * year and once enough of it has passed; a finished year forecasts to what was spent, a future one to nothing.
 */
export function forecastYearEnd(actualPence: number, year: number, now: Date): number | null {
  const { start, end } = financialYearRange(year);
  if (now.getTime() < start.getTime()) return null;
  if (now.getTime() >= end.getTime()) return actualPence;
  const elapsedDays = Math.max(1, Math.ceil((now.getTime() - start.getTime()) / DAY));
  if (elapsedDays < MINIMUM_FORECAST_DAYS) return null;
  const totalDays = Math.round((end.getTime() - start.getTime()) / DAY);
  return Math.round((actualPence * totalDays) / elapsedDays);
}
