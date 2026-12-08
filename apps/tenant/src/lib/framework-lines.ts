import { CQC_DOMAINS, type CqcDomain, type FrameworkBulkRow } from '@growthplug-care/shared-types';
import { CQC_DOMAIN_LABELS } from '../constants/cqc';
import { FRAMEWORK_BULK_COLUMNS, FRAMEWORK_BULK_LIST_SEPARATOR } from '../constants/frameworks';
import type { EditableLine, ParsedBulkUpload } from '../interfaces/framework.interface';
import { newId } from './reorder';

/** The non-empty lines of a block of text, trimmed. */
export function splitLines(text: string | null | undefined): string[] {
  return (text ?? '').split('\n').map((line) => line.trim()).filter(Boolean);
}

/** One line per entry, skipping blanks. */
export function joinLines(lines: string[]): string {
  return lines.map((line) => line.trim()).filter(Boolean).join('\n');
}

/** Lines ready to edit, each with a steady key. */
export function editableLines(text: string | null | undefined): EditableLine[] {
  return splitLines(text).map((line) => ({ key: newId(), text: line }));
}

/** Tags typed with commas between them, without blanks or repeats (case ignored). */
export function parseTags(text: string): string[] {
  const seen = new Set<string>();
  return text.split(',').map((tag) => tag.trim()).filter((tag) => {
    const key = tag.toLowerCase();
    if (!tag || seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

/** A copy of the list with the entry at `from` moved to `to`, as a drag and drop does. */
export function movedTo<T>(list: T[], from: number, to: number): T[] {
  if (from === to || from < 0 || to < 0 || from >= list.length || to >= list.length) return list;
  const next = [...list];
  const [entry] = next.splice(from, 1);
  next.splice(to, 0, entry);
  return next;
}

/** Reads a domain written as its name ("Well-led") or its key ("WELL_LED"). */
export function domainFrom(text: string): CqcDomain | null {
  const wanted = text.trim().toLowerCase().replace(/[\s_-]+/g, '');
  return CQC_DOMAINS.find((domain) => domain.toLowerCase().replace(/_/g, '') === wanted || CQC_DOMAIN_LABELS[domain].toLowerCase().replace(/[\s-]+/g, '') === wanted) ?? null;
}

/** Splits CSV or tab separated text (as pasted from a spreadsheet) into rows of cells, honouring quotes. */
export function parseDelimited(text: string): string[][] {
  const firstLine = text.split('\n', 1)[0] ?? '';
  const separator = firstLine.includes('\t') ? '\t' : ',';
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let quoted = false;
  for (let index = 0; index < text.length; index++) {
    const character = text[index];
    if (quoted) {
      if (character === '"' && text[index + 1] === '"') { cell += '"'; index++; }
      else if (character === '"') quoted = false;
      else cell += character;
    } else if (character === '"' && cell === '') quoted = true;
    else if (character === separator) { row.push(cell); cell = ''; }
    else if (character === '\n' || character === '\r') {
      if (character === '\r' && text[index + 1] === '\n') index++;
      row.push(cell); cell = '';
      if (row.some((value) => value.trim())) rows.push(row);
      row = [];
    } else cell += character;
  }
  row.push(cell);
  if (row.some((value) => value.trim())) rows.push(row);
  return rows;
}

/** Turns an uploaded sheet into framework rows. The first row must be the header; column order does not matter. */
export function parseFrameworkSheet(text: string): ParsedBulkUpload {
  const [header, ...body] = parseDelimited(text);
  if (!header) return { rows: [], problems: [{ row: 1, reason: 'The file is empty.' }] };
  const position = (key: string) => header.findIndex((cell) => cell.trim().toLowerCase() === FRAMEWORK_BULK_COLUMNS.find((column) => column.key === key)?.header.toLowerCase());
  const missing = FRAMEWORK_BULK_COLUMNS.filter((column) => column.required && position(column.key) < 0);
  if (missing.length) return { rows: [], problems: [{ row: 1, reason: `The header row is missing: ${missing.map((column) => column.header).join(', ')}.` }] };
  const read = (cells: string[], key: string) => { const at = position(key); return at < 0 ? '' : (cells[at] ?? '').trim(); };
  const list = (cells: string[], key: string) => read(cells, key).split(FRAMEWORK_BULK_LIST_SEPARATOR).map((value) => value.trim()).filter(Boolean);
  const rows: FrameworkBulkRow[] = [];
  const problems: ParsedBulkUpload['problems'] = [];
  body.forEach((cells, index) => {
    const rowNumber = index + 2;
    const reference = read(cells, 'reference');
    const heading = read(cells, 'heading');
    const domainCells = list(cells, 'domains');
    const domains = domainCells.map(domainFrom);
    if (!reference) { problems.push({ row: rowNumber, reason: 'It has no reference.' }); return; }
    if (heading.length < 2) { problems.push({ row: rowNumber, reason: 'It has no wording.' }); return; }
    if (!domainCells.length || domains.some((domain) => !domain)) { problems.push({ row: rowNumber, reason: `"${read(cells, 'domains') || 'blank'}" is not a list of key questions (Safe, Effective, Caring, Responsive, Well-led).` }); return; }
    rows.push({
      reference, heading, domains: [...new Set(domains as CqcDomain[])], description: read(cells, 'description') || undefined,
      questions: list(cells, 'questions'), expectedOutcomes: list(cells, 'expectedOutcomes'), evidenceRequirements: list(cells, 'evidenceRequirements'),
      breachIndicators: parseTags(read(cells, 'breachIndicators')),
    });
  });
  return { rows, problems };
}

/** A starter sheet with the header and one example row. */
export function frameworkSheetTemplate(): string {
  const quote = (value: string) => (/[",\n]/.test(value) ? `"${value.replace(/"/g, '""')}"` : value);
  const example: Record<string, string> = {
    reference: 'S1', heading: 'Learning culture', domains: 'Safe | Well-led', description: 'We have a proactive and positive culture of safety.',
    questions: 'Do staff know how to report concerns? | Are lessons shared with the team?', expectedOutcomes: 'Concerns are reported and acted on',
    evidenceRequirements: 'Incident log | Team meeting minutes', breachIndicators: 'Repeated incidents, No learning shared',
  };
  return [FRAMEWORK_BULK_COLUMNS.map((column) => column.header).join(','), FRAMEWORK_BULK_COLUMNS.map((column) => quote(example[column.key] ?? '')).join(',')].join('\n');
}
