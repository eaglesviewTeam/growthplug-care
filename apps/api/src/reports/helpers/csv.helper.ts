import type { ReportCell, ReportColumn, ReportRow } from '@growthplug-care/shared-types';

const FORMULA_START = /^[=+\-@\t\r]/;

/**
 * One CSV field. Text that a spreadsheet would read as a formula gets a leading quote so it
 * stays text; fields with commas, quotes or line breaks are wrapped and their quotes doubled.
 */
export function csvCell(value: ReportCell): string {
  if (value === null || value === undefined) return '';
  if (typeof value === 'number') return Number.isFinite(value) ? String(value) : '';
  const text = FORMULA_START.test(value) ? `'${value}` : value;
  return /[",\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

/** Excel opens a file with a byte order mark as UTF-8, so accents survive. */
export function toCsv(columns: ReportColumn[], rows: ReportRow[], note?: string | null): string {
  const lines = [columns.map((column) => csvCell(column.label)).join(',')];
  for (const row of rows) lines.push(columns.map((column) => csvCell(row[column.key] ?? null)).join(','));
  if (note) lines.push('', csvCell(note));
  return `﻿${lines.join('\r\n')}\r\n`;
}
