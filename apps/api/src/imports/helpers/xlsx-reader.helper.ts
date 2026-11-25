import { XLSX_LIMITS } from '../constants/import.constants';
import { walkXml, XmlReadError } from './xml.helper';
import { listZipEntries, readZipEntry, ZipReadError, type ZipEntryInfo } from './zip-reader.helper';

export interface WorkbookRead {
  /** Visible sheets, in workbook order, for a sheet picker. */
  sheetNames: string[];
  /** The sheet the rows come from. */
  sheetName: string;
  /** Every non-blank row, trimmed, as text. The first row is normally the headings. */
  rows: string[][];
}

export interface WorkbookOptions {
  sheetName?: string;
  maxRows?: number;
  maxColumns?: number;
}

/** A spreadsheet problem a person can fix, worded for them. */
export class SpreadsheetError extends Error {}

const SHEET_ROW_LIMIT = 1_048_576;
const BUILT_IN_DATE_FORMATS = new Set([14, 15, 16, 17, 18, 19, 20, 21, 22, 27, 28, 29, 30, 31, 32, 33, 34, 35, 36, 45, 46, 47, 50, 51, 52, 53, 54, 55, 56, 57, 58]);

/**
 * Reads the first (or a chosen) sheet of an .xlsx file as plain text, without any spreadsheet library.
 * Formulas are never evaluated: the value the file last saved is used. Merged cells give their value to the
 * top-left cell only. Macro-enabled, password-protected, oversized and malformed files are refused.
 */
export function readWorkbook(buffer: Buffer, options: WorkbookOptions = {}): WorkbookRead {
  try {
    return read(buffer, options);
  } catch (error) {
    if (error instanceof SpreadsheetError) throw error;
    if (error instanceof ZipReadError || error instanceof XmlReadError) throw new SpreadsheetError(error.message);
    throw new SpreadsheetError('That spreadsheet could not be read. Save it again as .xlsx, or as CSV, and upload it again.');
  }
}

/** True when the bytes begin like a zip archive (every .xlsx does). */
export const looksLikeZip = (buffer: Buffer): boolean => buffer.length >= 4 && buffer[0] === 0x50 && buffer[1] === 0x4b;
/** True for the older binary Excel (.xls) and for password-protected workbooks, which share one container format. */
export const looksLikeLegacyOffice = (buffer: Buffer): boolean => buffer.length >= 8 && buffer.readUInt32BE(0) === 0xd0cf11e0 && buffer.readUInt32BE(4) === 0xa1b11ae1;

function read(buffer: Buffer, options: WorkbookOptions): WorkbookRead {
  if (looksLikeLegacyOffice(buffer)) throw new SpreadsheetError('That is an older .xls file or a password-protected workbook. Save it as .xlsx without a password, or as CSV.');
  if (!looksLikeZip(buffer)) throw new SpreadsheetError('That does not look like an .xlsx spreadsheet.');
  const entries = listZipEntries(buffer, XLSX_LIMITS);
  const byName = new Map(entries.map((entry) => [entry.name.toLowerCase(), entry]));
  if (byName.has('xl/vbaproject.bin')) throw new SpreadsheetError('Macro-enabled workbooks (.xlsm) are not accepted. Save a copy as .xlsx and upload that.');
  const text = (name: string): string | null => {
    const entry = byName.get(name.toLowerCase());
    return entry ? readZipEntry(buffer, entry).toString('utf8').replace(/^﻿/, '') : null;
  };
  const contentTypes = text('[Content_Types].xml');
  if (contentTypes && /macroEnabled/i.test(contentTypes)) throw new SpreadsheetError('Macro-enabled workbooks (.xlsm) are not accepted. Save a copy as .xlsx and upload that.');

  const workbookPath = findWorkbookPath(text('_rels/.rels')) ?? 'xl/workbook.xml';
  const workbook = text(workbookPath);
  if (!workbook) throw new SpreadsheetError('That does not look like an .xlsx spreadsheet.');
  const { sheets, dateSystem1904 } = parseWorkbook(workbook);
  const relationships = parseRelationships(text(relationshipsPathFor(workbookPath)));
  const visible = sheets.filter((sheet) => sheet.state === 'visible');
  if (!visible.length) throw new SpreadsheetError('The workbook has no visible sheets.');
  const sheetNames = visible.map((sheet) => sheet.name);

  const strings = parseSharedStrings(text(relativeTo(workbookPath, relationships.sharedStrings ?? 'sharedStrings.xml')));
  const dateStyles = parseDateStyles(text(relativeTo(workbookPath, relationships.styles ?? 'styles.xml')));

  const candidates = options.sheetName ? visible.filter((sheet) => sheet.name === options.sheetName) : visible;
  if (!candidates.length) throw new SpreadsheetError(`The workbook has no sheet called "${options.sheetName}". Sheets: ${sheetNames.join(', ')}.`);
  for (const sheet of candidates) {
    const target = relationships.byId.get(sheet.relationshipId);
    const entry = target ? byName.get(relativeTo(workbookPath, target).toLowerCase()) : undefined;
    if (!entry) continue;
    const rows = parseSheet(readZipEntry(buffer, entry).toString('utf8').replace(/^﻿/, ''), { strings, dateStyles, dateSystem1904, maxRows: options.maxRows ?? XLSX_LIMITS.maxRows, maxColumns: options.maxColumns ?? XLSX_LIMITS.maxColumns });
    if (rows.length || options.sheetName) return { sheetNames, sheetName: sheet.name, rows };
  }
  return { sheetNames, sheetName: candidates[0].name, rows: [] };
}

interface SheetRef {
  name: string;
  relationshipId: string;
  state: 'visible' | 'hidden';
}

function parseWorkbook(xml: string): { sheets: SheetRef[]; dateSystem1904: boolean } {
  const sheets: SheetRef[] = [];
  let dateSystem1904 = false;
  walkXml(xml, (token) => {
    if (token.kind !== 'open') return;
    if (token.tag.name === 'sheet') {
      const state = token.tag.attributes['state'];
      sheets.push({ name: token.tag.attributes['name'] ?? '', relationshipId: token.tag.attributes['id'] ?? '', state: state === 'hidden' || state === 'veryHidden' ? 'hidden' : 'visible' });
    } else if (token.tag.name === 'workbookPr') dateSystem1904 = ['1', 'true'].includes(token.tag.attributes['date1904'] ?? '');
  });
  return { sheets, dateSystem1904 };
}

interface Relationships {
  byId: Map<string, string>;
  sharedStrings?: string;
  styles?: string;
}

function parseRelationships(xml: string | null): Relationships {
  const result: Relationships = { byId: new Map() };
  if (!xml) return result;
  walkXml(xml, (token) => {
    if (token.kind !== 'open' || token.tag.name !== 'Relationship') return;
    const { Id, Target, Type } = token.tag.attributes;
    if (!Id || !Target) return;
    result.byId.set(Id, Target);
    if (Type?.endsWith('/sharedStrings')) result.sharedStrings = Target;
    else if (Type?.endsWith('/styles')) result.styles = Target;
  });
  return result;
}

function findWorkbookPath(rootRelationships: string | null): string | null {
  if (!rootRelationships) return null;
  let found: string | null = null;
  walkXml(rootRelationships, (token) => {
    if (token.kind === 'open' && token.tag.name === 'Relationship' && token.tag.attributes['Type']?.endsWith('/officeDocument')) found = token.tag.attributes['Target'] ?? null;
  });
  return found ? relativeTo('', found) : null;
}

const relationshipsPathFor = (partPath: string): string => {
  const slash = partPath.lastIndexOf('/');
  return `${partPath.slice(0, slash + 1)}_rels/${partPath.slice(slash + 1)}.rels`;
};

/** Resolves a relationship target against the part that holds it, refusing paths that climb out of the package. */
function relativeTo(basePart: string, target: string): string {
  const segments = target.startsWith('/') ? [] : basePart.split('/').slice(0, -1);
  for (const part of target.split('/')) {
    if (part === '' || part === '.') continue;
    if (part === '..') {
      if (!segments.length) throw new SpreadsheetError('This file contains parts with unsafe names, so it was refused.');
      segments.pop();
    } else segments.push(part);
  }
  return segments.join('/');
}

function parseSharedStrings(xml: string | null): string[] {
  if (!xml) return [];
  const strings: string[] = [];
  let current: string | null = null;
  let inText = false;
  let phoneticDepth = 0;
  walkXml(xml, (token) => {
    if (token.kind === 'open') {
      if (token.tag.name === 'si') current = '';
      else if (token.tag.name === 'rPh') phoneticDepth++;
      else if (token.tag.name === 't') inText = true;
    } else if (token.kind === 'close') {
      if (token.tag.name === 'si') {
        strings.push(current ?? '');
        current = null;
      } else if (token.tag.name === 'rPh') phoneticDepth--;
      else if (token.tag.name === 't') inText = false;
    } else if (inText && current !== null && phoneticDepth === 0) current += token.text;
  });
  return strings;
}

/** Which cell styles (by index) show dates, from the number formats in the styles part. */
function parseDateStyles(xml: string | null): Set<number> {
  const dateStyles = new Set<number>();
  if (!xml) return dateStyles;
  const customFormats = new Map<number, string>();
  let inCellFormats = false;
  let index = 0;
  walkXml(xml, (token) => {
    if (token.kind === 'open') {
      if (token.tag.name === 'numFmt') customFormats.set(Number(token.tag.attributes['numFmtId']), token.tag.attributes['formatCode'] ?? '');
      else if (token.tag.name === 'cellXfs') inCellFormats = true;
      else if (inCellFormats && token.tag.name === 'xf') {
        const id = Number(token.tag.attributes['numFmtId'] ?? 0);
        if (BUILT_IN_DATE_FORMATS.has(id) || (customFormats.has(id) && formatShowsDate(customFormats.get(id) as string))) dateStyles.add(index);
        index++;
      }
    } else if (token.kind === 'close' && token.tag.name === 'cellXfs') inCellFormats = false;
  });
  return dateStyles;
}

/** True when a custom number format contains date or time parts (ignoring quoted text and [colour] or [locale] codes). */
export function formatShowsDate(code: string): boolean {
  const stripped = code.replace(/"[^"]*"/g, '').replace(/\[[^\]]*\]/g, '').replace(/\\./g, '');
  return /[dmyhs]/i.test(stripped.replace(/general/gi, ''));
}

interface SheetContext {
  strings: string[];
  dateStyles: Set<number>;
  dateSystem1904: boolean;
  maxRows: number;
  maxColumns: number;
}

function parseSheet(xml: string, context: SheetContext): string[][] {
  const rows = new Map<number, Map<number, string>>();
  let rowIndex = -1;
  let nextRow = 0;
  let columnIndex = -1;
  let cell: { type: string; style: number; value: string; inline: string; hasValue: boolean } | null = null;
  let capture: 'v' | 'is' | null = null;
  let inInlineText = false;
  let widest = 0;
  let nonEmptyRows = 0;

  const finishCell = () => {
    if (!cell || rowIndex < 0 || columnIndex < 0) return;
    const text = cellText(cell, context).trim();
    if (text === '') return;
    if (columnIndex >= context.maxColumns) throw new SpreadsheetError(`The sheet has more than ${context.maxColumns} columns with data. Remove the extra columns and upload again.`);
    let row = rows.get(rowIndex);
    if (!row) {
      if (++nonEmptyRows > context.maxRows + 1) throw new SpreadsheetError(`The sheet has more than ${context.maxRows.toLocaleString('en-GB')} rows. Split it into smaller files.`);
      row = new Map();
      rows.set(rowIndex, row);
    }
    row.set(columnIndex, text);
    widest = Math.max(widest, columnIndex + 1);
  };

  walkXml(xml, (token) => {
    if (token.kind === 'open') {
      const { name, attributes } = token.tag;
      if (name === 'row') {
        rowIndex = attributes['r'] ? Number(attributes['r']) - 1 : nextRow;
        if (!Number.isInteger(rowIndex) || rowIndex < 0 || rowIndex >= SHEET_ROW_LIMIT) throw new SpreadsheetError('The sheet is not valid.');
        nextRow = rowIndex + 1;
        columnIndex = -1;
      } else if (name === 'c') {
        columnIndex = attributes['r'] ? columnFromReference(attributes['r']) : columnIndex + 1;
        cell = { type: attributes['t'] ?? 'n', style: Number(attributes['s'] ?? 0), value: '', inline: '', hasValue: false };
      } else if (cell && name === 'v') capture = 'v';
      else if (cell && name === 'is') capture = 'is';
      else if (cell && capture === 'is' && name === 't') inInlineText = true;
    } else if (token.kind === 'close') {
      const { name } = token.tag;
      if (name === 'c') {
        finishCell();
        cell = null;
      } else if (name === 'v' || name === 'is') capture = null;
      else if (name === 't') inInlineText = false;
    } else if (cell) {
      if (capture === 'v') {
        cell.value += token.text;
        cell.hasValue = true;
      } else if (capture === 'is' && inInlineText) cell.inline += token.text;
    }
  });

  const ordered = [...rows.entries()].sort((left, right) => left[0] - right[0]);
  return ordered.map(([, row]) => Array.from({ length: widest }, (_, column) => row.get(column) ?? ''));
}

function cellText(cell: { type: string; style: number; value: string; inline: string; hasValue: boolean }, context: SheetContext): string {
  switch (cell.type) {
    case 's':
      return context.strings[Number(cell.value)] ?? '';
    case 'inlineStr':
      return cell.inline;
    case 'str':
      return cell.value;
    case 'b':
      return cell.value.trim() === '1' ? 'TRUE' : 'FALSE';
    case 'e':
      return '';
    case 'd':
      return cell.value.replace('T', ' ').replace(/Z$/, '').replace(/:00(\.0+)?$/, '');
    default: {
      if (!cell.hasValue || cell.value.trim() === '') return '';
      const number = Number(cell.value);
      if (!Number.isFinite(number)) return cell.value;
      return context.dateStyles.has(cell.style) ? serialToDateText(number, context.dateSystem1904) : numberText(number);
    }
  }
}

/** Whole numbers print without a decimal point; other numbers keep up to 15 significant digits so 0.1 + 0.2 shows as 0.3. */
export function numberText(number: number): string {
  if (Number.isInteger(number) && Math.abs(number) < 1e15) return String(number);
  return String(Number(number.toPrecision(15)));
}

/**
 * Turns a spreadsheet date serial into text the importer reads: 2026-03-31, or 2026-03-31 14:30 when it has a time,
 * or 14:30 for a time on its own. The 1900 system treats 1900 as a leap year (serial 60 is the day that never was),
 * so serials from 61 count from 30 December 1899.
 */
export function serialToDateText(serial: number, dateSystem1904 = false): string {
  const wholeDays = Math.floor(serial);
  const seconds = Math.round((serial - wholeDays) * 86_400);
  const carry = seconds === 86_400 ? 1 : 0;
  const days = wholeDays + carry;
  const secondOfDay = carry ? 0 : seconds;
  const timeText = `${String(Math.floor(secondOfDay / 3600)).padStart(2, '0')}:${String(Math.floor((secondOfDay % 3600) / 60)).padStart(2, '0')}${secondOfDay % 60 ? `:${String(secondOfDay % 60).padStart(2, '0')}` : ''}`;
  if (!dateSystem1904 && days === 0) return timeText;
  if (dateSystem1904 && days === 0 && secondOfDay > 0) return timeText;
  let epoch: number;
  if (dateSystem1904) epoch = Date.UTC(1904, 0, 1);
  else if (days < 60) epoch = Date.UTC(1899, 11, 31);
  else epoch = Date.UTC(1899, 11, 30);
  if (!dateSystem1904 && days === 60) return '1900-02-29';
  const date = new Date(epoch + days * 86_400_000);
  const dateText = `${String(date.getUTCFullYear()).padStart(4, '0')}-${String(date.getUTCMonth() + 1).padStart(2, '0')}-${String(date.getUTCDate()).padStart(2, '0')}`;
  return secondOfDay ? `${dateText} ${timeText}` : dateText;
}

/** A1 style reference to a zero-based column index; null-safe for bad references. */
export function columnFromReference(reference: string): number {
  const letters = /^[A-Za-z]+/.exec(reference)?.[0];
  if (!letters) throw new SpreadsheetError('The sheet is not valid.');
  let index = 0;
  for (const letter of letters.toUpperCase()) index = index * 26 + (letter.charCodeAt(0) - 64);
  return index - 1;
}

export type { ZipEntryInfo };
