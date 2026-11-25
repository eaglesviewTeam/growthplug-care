import { BadRequestException } from '@nestjs/common';
import { REPORT_FILTER_KEYS, type ReportFilters } from '@growthplug-care/shared-types';
import type { ReportDateRange, ReportHome } from '../interfaces/report-definition.interface';

const DATE_ONLY = /^\d{4}-\d{2}-\d{2}$/;
const DAY_MS = 86_400_000;

/** Keeps only the known filters that have a value, trimmed. */
export function cleanFilters(input: Record<string, unknown>): ReportFilters {
  const cleaned: ReportFilters = {};
  for (const key of REPORT_FILTER_KEYS) {
    const value = input[key];
    if (typeof value === 'string' && value.trim()) cleaned[key] = value.trim();
  }
  return cleaned;
}

/** Narrows the homes the user may see by the region and care home filters. A home they cannot see simply yields none. */
export function selectHomes(allowed: ReportHome[], filters: ReportFilters): ReportHome[] {
  return allowed.filter((home) => (!filters.regionId || home.regionId === filters.regionId) && (!filters.careHomeId || home.id === filters.careHomeId));
}

function parseDay(value: string, label: string): Date {
  const date = new Date(`${value}T00:00:00.000Z`);
  if (!DATE_ONLY.test(value) || Number.isNaN(date.getTime())) throw new BadRequestException(`${label} is not a valid date.`);
  return date;
}

/** The chosen end date covers its whole day. */
export function dateRangeOf(filters: ReportFilters): ReportDateRange | null {
  if (!filters.startDate && !filters.endDate) return null;
  const range: ReportDateRange = {};
  if (filters.startDate) range.gte = parseDay(filters.startDate, 'The start date');
  if (filters.endDate) range.lt = new Date(parseDay(filters.endDate, 'The end date').getTime() + DAY_MS);
  if (range.gte && range.lt && range.lt <= range.gte) throw new BadRequestException('The end date cannot be before the start date.');
  return range;
}

/** `{ [field]: { gte, lt } }` for a range, or nothing when there is none. */
export function rangeWhere(field: string, range: ReportDateRange | null): Record<string, unknown> {
  return range ? { [field]: range } : {};
}

/** The value when it is one of the allowed ones; a 400 with the allowed list otherwise. */
export function enumValue<T extends string>(value: string | undefined, allowed: readonly T[], label: string): T | undefined {
  if (!value) return undefined;
  if (!allowed.includes(value as T)) throw new BadRequestException(`${label} must be one of: ${allowed.join(', ')}.`);
  return value as T;
}

export const dateOnly = (value: Date | null | undefined): string | null => (value ? value.toISOString().slice(0, 10) : null);
export const yesNo = (value: boolean): string => (value ? 'Yes' : 'No');
export const percentOf = (part: number, whole: number): number => (whole ? Math.round((part / whole) * 100) : 0);
