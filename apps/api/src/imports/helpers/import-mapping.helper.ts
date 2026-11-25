import type { Prisma } from '@growthplug-care/db';
import type { ImportColumn, ImportValues } from '../interfaces/import-definition.interface';

const squash = (text: string) => text.toLowerCase().replace(/[^a-z0-9]/g, '');

/** Pairs each column the system knows with the file header that looks the same by key or label. */
export function suggestMapping(columns: ImportColumn[], headers: string[]): Record<string, string> {
  const mapping: Record<string, string> = {};
  const taken = new Set<string>();
  for (const column of columns) {
    const header = headers.find((candidate) => !taken.has(candidate) && [squash(column.key), squash(column.label)].includes(squash(candidate)));
    if (header) {
      mapping[column.key] = header;
      taken.add(header);
    }
  }
  return mapping;
}

/** Required columns with no source header chosen. */
export function missingRequiredColumns(columns: ImportColumn[], mapping: Record<string, string>): ImportColumn[] {
  return columns.filter((column) => column.required && !mapping[column.key]);
}

/** Reads one stored row through the mapping into the values the definition checks. */
export function applyMapping(columns: ImportColumn[], mapping: Record<string, string>, raw: Record<string, string>): ImportValues {
  const values: ImportValues = {};
  for (const column of columns) {
    const header = mapping[column.key];
    values[column.key] = header ? (raw[header] ?? '').trim() : '';
  }
  return values;
}

/** Drops mapping entries that point at unknown columns or headers the file does not have. */
export function cleanMapping(columns: ImportColumn[], headers: string[], mapping: Record<string, string>): Record<string, string> {
  const known = new Set(columns.map((column) => column.key));
  const cleaned: Record<string, string> = {};
  for (const [key, header] of Object.entries(mapping)) if (known.has(key) && headers.includes(header)) cleaned[key] = header;
  return cleaned;
}

/** The mapping and the file's headings in their original order, kept together because the database does not keep key order. */
export interface StoredMapping {
  fields: Record<string, string>;
  headers: string[];
  /** The worksheet the records came from, for an Excel upload. */
  sheetName: string | null;
}

export const packMapping = (fields: Record<string, string>, headers: string[], sheetName: string | null = null): Prisma.InputJsonObject => ({ fields, headers, sheetName });

export function unpackMapping(stored: unknown): StoredMapping {
  const value = (stored ?? {}) as Partial<StoredMapping>;
  return { fields: value.fields ?? {}, headers: value.headers ?? [], sheetName: value.sheetName ?? null };
}
