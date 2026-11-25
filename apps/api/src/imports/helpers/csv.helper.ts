import { FORMULA_PREFIX } from '../constants/import.constants';

export interface ParsedCsv {
  headers: string[];
  rows: string[][];
}

/**
 * Reads CSV text: handles a byte-order mark, quoted cells with commas, doubled quotes and line breaks,
 * and CRLF, LF or CR line endings. Blank lines are skipped. Cells are trimmed.
 */
export function parseCsv(input: string): ParsedCsv {
  const text = input.charCodeAt(0) === 0xfeff ? input.slice(1) : input;
  const records: string[][] = [];
  let record: string[] = [];
  let cell = '';
  let quoted = false;
  let started = false;
  const endCell = () => {
    record.push(cell.trim());
    cell = '';
  };
  const endRecord = () => {
    endCell();
    if (record.some((value) => value !== '')) records.push(record);
    record = [];
    started = false;
  };
  for (let index = 0; index < text.length; index++) {
    const char = text[index];
    if (quoted) {
      if (char === '"') {
        if (text[index + 1] === '"') {
          cell += '"';
          index++;
        } else quoted = false;
      } else cell += char;
      continue;
    }
    if (char === '"' && cell === '') {
      quoted = true;
      started = true;
    } else if (char === ',') {
      endCell();
      started = true;
    } else if (char === '\r') {
      if (text[index + 1] === '\n') index++;
      endRecord();
    } else if (char === '\n') endRecord();
    else {
      cell += char;
      started = true;
    }
  }
  if (started || cell !== '' || record.length) endRecord();
  const [headers = [], ...rows] = records;
  return { headers, rows };
}

/** Turns the cell into text that is safe to open in a spreadsheet, quoting it when needed. */
export function csvCell(value: unknown): string {
  let text = value === null || value === undefined ? '' : String(value);
  if (FORMULA_PREFIX.test(text)) text = `'${text}`;
  return /[",\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

export function toCsv(headers: string[], rows: unknown[][]): string {
  return [headers, ...rows].map((row) => row.map(csvCell).join(',')).join('\r\n') + '\r\n';
}
