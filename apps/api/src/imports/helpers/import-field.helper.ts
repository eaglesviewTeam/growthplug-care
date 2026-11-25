/** Small readers for cell values. Each returns the cleaned value, or a sentence saying what is wrong. */
export type FieldResult<T> = { value: T } | { error: string };

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const ISO_DATE = /^(\d{4})-(\d{2})-(\d{2})(?:[T ](\d{2}):(\d{2})(?::(\d{2}))?(?:Z)?)?$/;
const UK_DATE = /^(\d{1,2})\/(\d{1,2})\/(\d{4})(?:\s+(\d{1,2}):(\d{2}))?$/;

export const isError = <T>(result: FieldResult<T>): result is { error: string } => 'error' in result;

/** Reads a date written as 2026-03-31, 2026-03-31 14:30 or 31/03/2026. Impossible dates are rejected. */
export function parseImportDate(text: string): Date | null {
  const iso = ISO_DATE.exec(text);
  const uk = iso ? null : UK_DATE.exec(text);
  const parts = iso ? [iso[1], iso[2], iso[3], iso[4], iso[5], iso[6]] : uk ? [uk[3], uk[2], uk[1], uk[4], uk[5], undefined] : null;
  if (!parts) return null;
  const [year, month, day, hour, minute, second] = parts.map((part) => (part === undefined ? 0 : Number(part)));
  const date = new Date(Date.UTC(year, month - 1, day, hour, minute, second));
  const valid = date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day && hour < 24 && minute < 60;
  return valid ? date : null;
}

export function readDate(text: string | undefined, label: string, required: boolean): FieldResult<Date | null> {
  if (!text) return required ? { error: `${label} is required.` } : { value: null };
  const date = parseImportDate(text);
  return date ? { value: date } : { error: `${label} "${text}" is not a date. Use 2026-03-31 or 31/03/2026.` };
}

/** Matches an enum value ignoring case, spaces and hyphens (so "Part compliant" is not accepted, but "in progress" is). */
export function readEnum<T extends string>(text: string | undefined, allowed: readonly T[], label: string, fallback?: T): FieldResult<T> {
  if (!text) return fallback ? { value: fallback } : { error: `${label} is required.` };
  const wanted = text.trim().toUpperCase().replace(/[\s-]+/g, '_');
  const match = allowed.find((candidate) => candidate === wanted);
  return match ? { value: match } : { error: `${label} "${text}" is not one of: ${allowed.join(', ')}.` };
}

export function readInteger(text: string | undefined, label: string, options: { min?: number; max?: number; required?: boolean; fallback?: number } = {}): FieldResult<number | null> {
  if (!text) {
    if (options.fallback !== undefined) return { value: options.fallback };
    return options.required ? { error: `${label} is required.` } : { value: null };
  }
  const number = Number(text);
  if (!Number.isInteger(number)) return { error: `${label} "${text}" must be a whole number.` };
  if (options.min !== undefined && number < options.min) return { error: `${label} must be at least ${options.min}.` };
  if (options.max !== undefined && number > options.max) return { error: `${label} must be at most ${options.max}.` };
  return { value: number };
}

export function readBoolean(text: string | undefined, label: string, fallback = false): FieldResult<boolean> {
  if (!text) return { value: fallback };
  const lowered = text.trim().toLowerCase();
  if (['yes', 'y', 'true', '1'].includes(lowered)) return { value: true };
  if (['no', 'n', 'false', '0'].includes(lowered)) return { value: false };
  return { error: `${label} "${text}" must be yes or no.` };
}

export function readEmail(text: string | undefined, label: string, required: boolean): FieldResult<string | null> {
  if (!text) return required ? { error: `${label} is required.` } : { value: null };
  return EMAIL.test(text) ? { value: text.trim().toLowerCase() } : { error: `${label} "${text}" is not an email address.` };
}

export function readText(text: string | undefined, label: string, options: { required?: boolean; max?: number } = {}): FieldResult<string | null> {
  if (!text) return options.required ? { error: `${label} is required.` } : { value: null };
  if (options.max && text.length > options.max) return { error: `${label} is longer than ${options.max} characters.` };
  return { value: text };
}

/** Values separated by semicolons, for example several care home codes in one cell. */
export function readList(text: string | undefined): string[] {
  return (text ?? '').split(';').map((part) => part.trim()).filter(Boolean);
}

/** Collects errors from field results, returning the values for the ones that passed. */
export class FieldCollector {
  readonly errors: string[] = [];

  take<T>(result: FieldResult<T>): T | undefined {
    if (isError(result)) {
      this.errors.push(result.error);
      return undefined;
    }
    return result.value;
  }

  add(error: string | null | false | undefined): void {
    if (error) this.errors.push(error);
  }
}

/** Lookup maps are keyed in lower case so "OAK" and "oak" find the same record. */
export const lookupKey = (text: string): string => text.trim().toLowerCase();

/** A date as the day it falls on, for duplicate keys. */
export const dayKey = (date: Date | null): string => (date ? date.toISOString().slice(0, 10) : '');

/** Matches text to one of a fixed list of names ignoring case, and gives back the name as the list spells it. */
export function canonicalName(text: string | undefined, names: readonly string[]): string | null {
  if (!text) return null;
  return names.find((name) => name.toLowerCase() === text.trim().toLowerCase()) ?? null;
}
