import { BadRequestException } from '@nestjs/common';
import type { PaginationOptionsDto } from '../dto/pagination.dto';

const DATE_ONLY = /^\d{4}-\d{2}-\d{2}$/;

/**
 * Merges the caller's organisation into a where clause. Every organisation-owned
 * query goes through this so the scope cannot be forgotten in one branch.
 */
export function scopeToOrganisation<T extends Record<string, any>>(
  organisationId: string,
  where: T = {} as T,
): T & { organisationId: string } {
  return { ...where, organisationId };
}

export function searchFilter(search: string | undefined, fields: string[]) {
  if (!search?.trim()) return {};
  return { OR: fields.map((field) => ({ [field]: { contains: search.trim(), mode: 'insensitive' } })) };
}

/** A date-only endDate covers that whole day. */
export function dateRangeFilter(query: PaginationOptionsDto, field = 'createdAt') {
  if (!query.startDate && !query.endDate) return {};
  const start = query.startDate ? parseDate(query.startDate, 'startDate') : null;
  const end = query.endDate ? parseDate(query.endDate, 'endDate') : null;
  const wholeDay = DATE_ONLY.test(query.endDate ?? '');
  if (end && wholeDay) end.setUTCDate(end.getUTCDate() + 1);
  return {
    [field]: {
      ...(start ? { gte: start } : {}),
      ...(end ? (wholeDay ? { lt: end } : { lte: end }) : {}),
    },
  };
}

/** `{ [field]: value }` when value is a member of the enum; 400 otherwise. */
export function enumFilter(value: string | undefined, allowed: readonly string[], field: string) {
  if (!value) return {};
  if (!allowed.includes(value)) throw new BadRequestException(`Unknown ${field} "${value}".`);
  return { [field]: value };
}

export function parseDate(value: string, label: string): Date {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) throw new BadRequestException(`${label} is not a valid date.`);
  return date;
}
