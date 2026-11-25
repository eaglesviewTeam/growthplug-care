import { looksLikeLegacyOffice, readWorkbook, SpreadsheetError } from './xlsx-reader.helper';
import { parseCsv } from './csv.helper';

export interface ParsedUpload {
  headers: string[];
  rows: string[][];
  /** Visible sheet names for a workbook; null for CSV. */
  sheetNames: string[] | null;
  sheetName: string | null;
}

export type UploadKind = 'csv' | 'xlsx';

/** Decides how to read an upload from its name, or throws a sentence saying what to do instead. */
export function uploadKind(fileName: string): UploadKind {
  const lowered = fileName.toLowerCase();
  if (/\.xlsx$/.test(lowered)) return 'xlsx';
  if (/\.(csv|txt)$/.test(lowered)) return 'csv';
  if (/\.xlsm$/.test(lowered)) throw new SpreadsheetError('Macro-enabled workbooks (.xlsm) are not accepted. Save a copy as .xlsx and upload that.');
  if (/\.(xls|ods|numbers)$/.test(lowered)) throw new SpreadsheetError('Save the spreadsheet as .xlsx (Excel workbook) or CSV, then upload that.');
  throw new SpreadsheetError('Upload a CSV file or an Excel workbook (.xlsx).');
}

/** Reads a CSV or .xlsx upload into headings and rows, the shape the rest of the importer works with. */
export function readUpload(file: { originalname: string; buffer: Buffer }, sheetName?: string): ParsedUpload {
  if (uploadKind(file.originalname) === 'xlsx') {
    const workbook = readWorkbook(file.buffer, { sheetName });
    const [headers = [], ...rows] = workbook.rows;
    return { headers, rows, sheetNames: workbook.sheetNames, sheetName: workbook.sheetName };
  }
  if (file.buffer.includes(0) || looksLikeLegacyOffice(file.buffer)) throw new SpreadsheetError('That does not look like a CSV text file.');
  const parsed = parseCsv(file.buffer.toString('utf8'));
  return { headers: parsed.headers, rows: parsed.rows, sheetNames: null, sheetName: null };
}
