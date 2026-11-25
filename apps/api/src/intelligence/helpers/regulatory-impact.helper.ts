import { MATCHED_TERMS_SHOWN, MATCH_TEXT_LIMIT, REGULATORY_MATCH_LIMIT, REGULATORY_MATCH_THRESHOLD } from '../constants/intelligence.constants';
import { coverage, tokenSet } from './text-similarity.helper';

export interface RegulatoryText {
  title: string;
  summary: string;
  body?: string | null;
}

export interface ImpactRequirement {
  id: string;
  reference: string;
  title: string;
  description?: string | null;
  categoryName: string;
  sourceReference?: string | null;
  requirementReference?: string | null;
  assignmentCount: number;
}

export interface ImpactMatch {
  requirementId: string;
  score: number;
  matchedTerms: string[];
}

const SOURCE_REFERENCE_BOOST = 0.5;

const normalise = (value: string) => value.toLowerCase().replace(/\s+/g, ' ').trim();

/** How closely one requirement matches an update, without applying the cut-off. */
export function scoreRequirement(update: RegulatoryText, requirement: ImpactRequirement): { score: number; matchedTerms: string[] } {
  const text = `${update.title}\n${update.summary}\n${update.body ?? ''}`.slice(0, MATCH_TEXT_LIMIT);
  const words = tokenSet(text);
  const candidate = tokenSet(requirement.title, requirement.description, requirement.categoryName);
  const titleCoverage = coverage(words, tokenSet(requirement.title));
  const overall = coverage(words, candidate);
  let score = Math.max(titleCoverage.score, overall.score * 0.8);
  const matched = new Set([...titleCoverage.matched, ...overall.matched]);
  const references = [requirement.sourceReference, requirement.requirementReference].filter((entry): entry is string => !!entry && entry.trim().length >= 4);
  const lowered = normalise(text);
  if (references.some((reference) => lowered.includes(normalise(reference)))) {
    score = Math.min(1, score + SOURCE_REFERENCE_BOOST);
    matched.add('source reference');
  }
  return { score: Math.round(score * 100) / 100, matchedTerms: [...matched].slice(0, MATCHED_TERMS_SHOWN) };
}

/** Requirements the update may affect, best first. A requirement whose source reference is quoted in the update scores highest. */
export function matchRequirements(update: RegulatoryText, requirements: ImpactRequirement[]): ImpactMatch[] {
  const matches: ImpactMatch[] = [];
  for (const requirement of requirements) {
    const { score, matchedTerms } = scoreRequirement(update, requirement);
    if (score >= REGULATORY_MATCH_THRESHOLD) matches.push({ requirementId: requirement.id, score, matchedTerms });
  }
  return matches.sort((left, right) => right.score - left.score).slice(0, REGULATORY_MATCH_LIMIT);
}

/** Plain wording for the impact panel when no AI summary is available. */
export function describeImpact(update: RegulatoryText, matchCount: number, homeCount: number): string {
  if (!matchCount) return 'No existing requirements look closely related. A person should check whether a new requirement is needed.';
  const requirementWord = matchCount === 1 ? 'requirement' : 'requirements';
  const homeWord = homeCount === 1 ? 'care home' : 'care homes';
  return `${matchCount} ${requirementWord} may be affected, assigned to ${homeCount} ${homeWord} in total. Read "${update.title}" and decide whether each needs a review.`;
}

export interface RegulatoryAssistance {
  summary: string;
  requirementReferences: string[];
}

/** Keeps only what was offered: the model may choose from the listed references and write a short summary. */
export function validateRegulatoryAssistance(raw: unknown, offeredReferences: readonly string[]): RegulatoryAssistance | null {
  if (!raw || typeof raw !== 'object') return null;
  const value = raw as Record<string, unknown>;
  const summary = typeof value['summary'] === 'string' ? value['summary'].trim().slice(0, 1200) : '';
  if (!summary) return null;
  const listed = Array.isArray(value['requirementReferences']) ? value['requirementReferences'] : [];
  const requirementReferences = [...new Set(listed.filter((entry): entry is string => typeof entry === 'string' && offeredReferences.includes(entry)))];
  return { summary, requirementReferences };
}

export interface ParsedRegulatoryRow {
  title: string;
  source: string;
  sourceUrl?: string;
  summary: string;
  body?: string;
  publishedAt?: string;
  effectiveDate?: string;
}

const COLUMN_ALIASES: Record<string, keyof ParsedRegulatoryRow> = {
  title: 'title', source: 'source', url: 'sourceUrl', sourceurl: 'sourceUrl', link: 'sourceUrl', summary: 'summary', body: 'body', text: 'body',
  published: 'publishedAt', publishedat: 'publishedAt', publisheddate: 'publishedAt', effective: 'effectiveDate', effectivedate: 'effectiveDate',
};

/** Splits CSV text into rows, honouring quoted fields with commas, quotes and line breaks. */
export function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = '';
  let quoted = false;
  const source = text.replace(/^﻿/, '');
  for (let index = 0; index < source.length; index++) {
    const character = source[index];
    if (quoted) {
      if (character === '"' && source[index + 1] === '"') { field += '"'; index++; }
      else if (character === '"') quoted = false;
      else field += character;
    } else if (character === '"') quoted = true;
    else if (character === ',') { row.push(field); field = ''; }
    else if (character === '\n' || character === '\r') {
      if (character === '\r' && source[index + 1] === '\n') index++;
      row.push(field); field = '';
      if (row.some((cell) => cell.trim())) rows.push(row);
      row = [];
    } else field += character;
  }
  row.push(field);
  if (row.some((cell) => cell.trim())) rows.push(row);
  return rows;
}

const isDate = (value: string) => /^\d{4}-\d{2}-\d{2}/.test(value) && !Number.isNaN(new Date(value).getTime());

/** Turns pasted JSON (an array of objects) or CSV (with a header row) into validated rows and per-row errors. */
export function parseRegulatoryImport(format: 'json' | 'csv', content: string): { rows: Array<{ row: number; value: ParsedRegulatoryRow }>; errors: Array<{ row: number; message: string }> } {
  let records: Array<Record<string, unknown>> = [];
  if (format === 'json') {
    let parsed: unknown;
    try { parsed = JSON.parse(content); } catch { return { rows: [], errors: [{ row: 0, message: 'The text is not valid JSON.' }] }; }
    const list = Array.isArray(parsed) ? parsed : (parsed as { updates?: unknown })?.updates;
    if (!Array.isArray(list)) return { rows: [], errors: [{ row: 0, message: 'Expected a list of updates.' }] };
    records = list.map((entry) => (entry && typeof entry === 'object' ? (entry as Record<string, unknown>) : {}));
  } else {
    const [header, ...data] = parseCsv(content);
    if (!header) return { rows: [], errors: [{ row: 0, message: 'The file is empty.' }] };
    const keys = header.map((name) => name.toLowerCase().replace(/[^a-z]/g, ''));
    records = data.map((cells) => Object.fromEntries(keys.map((key, column) => [key, cells[column] ?? ''])));
  }
  const rows: Array<{ row: number; value: ParsedRegulatoryRow }> = [];
  const errors: Array<{ row: number; message: string }> = [];
  records.forEach((record, index) => {
    const rowNumber = index + 1;
    const mapped: Partial<Record<keyof ParsedRegulatoryRow, string>> = {};
    for (const [key, raw] of Object.entries(record)) {
      const target = COLUMN_ALIASES[key.toLowerCase().replace(/[^a-z]/g, '')];
      if (target && raw !== null && raw !== undefined && String(raw).trim()) mapped[target] = String(raw).trim();
    }
    const problems: string[] = [];
    if (!mapped.title) problems.push('a title is needed');
    if (!mapped.source) problems.push('a source is needed');
    if (!mapped.summary) problems.push('a summary is needed');
    for (const field of ['publishedAt', 'effectiveDate'] as const) if (mapped[field] && !isDate(mapped[field] as string)) problems.push(`${field === 'publishedAt' ? 'the published date' : 'the effective date'} must look like 2026-04-01`);
    if (mapped.sourceUrl && !/^https?:\/\//i.test(mapped.sourceUrl)) problems.push('the link must start with http:// or https://');
    if (problems.length) errors.push({ row: rowNumber, message: `Row ${rowNumber}: ${problems.join(', ')}.` });
    else rows.push({ row: rowNumber, value: mapped as ParsedRegulatoryRow });
  });
  return { rows, errors };
}

const REGULATORY_MOVES: Record<string, string[]> = {
  NEW: ['REVIEWED', 'DISMISSED'],
  REVIEWED: ['ACTIONED', 'DISMISSED', 'NEW'],
  ACTIONED: ['REVIEWED'],
  DISMISSED: ['NEW'],
};

/** The statuses an update may move to from where it is. */
export function canMoveRegulatoryStatus(from: string, to: string): boolean {
  return (REGULATORY_MOVES[from] ?? []).includes(to);
}
