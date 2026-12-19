import { createRequire } from 'module';
import { join } from 'path';
import { EXTRACTED_TEXT_LIMIT } from '../constants/document.constants';

const WORD_MIME = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';
const PRESENTATION_MIME = 'application/vnd.openxmlformats-officedocument.presentationml.presentation';
const SPREADSHEET_MIME = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';

type OptionalParser<Result> = (buffer: Buffer) => Promise<Result>;

/**
 * Loads an optional parser by name so the build never depends on it being installed. A plain `require(name)` with a
 * variable would be rewritten by webpack into a lookup that always fails in the built API, so the package is loaded
 * through Node's own resolver, from the folder the API runs in.
 */
function loadOptional(name: string): unknown {
  try {
    return createRequire(join(process.cwd(), 'noop.js'))(name);
  } catch {
    return null;
  }
}

/** Collapses whitespace and cuts the text to the stored limit. */
export function tidyText(text: string): string {
  return text.replace(/\r/g, '').replace(/[ \t]+/g, ' ').replace(/\n{3,}/g, '\n\n').trim().slice(0, EXTRACTED_TEXT_LIMIT);
}

const PLAIN_EXTENSIONS = new Set(['txt', 'md', 'markdown', 'csv', 'tsv', 'json', 'log']);
const MARKUP_EXTENSIONS = new Set(['html', 'htm', 'xml']);

const XML_ENTITIES: Record<string, string> = { '&amp;': '&', '&lt;': '<', '&gt;': '>', '&quot;': '"', '&apos;': "'" };
const decodeEntities = (value: string) => value.replace(/&(amp|lt|gt|quot|apos);/g, (match) => XML_ENTITIES[match] ?? match).replace(/&#(\d+);/g, (_, code: string) => String.fromCharCode(Number(code)));

/** Drops the tags from HTML or XML and keeps the words, with a line break where a block ended. */
export function stripMarkup(markup: string): string {
  return decodeEntities(markup.replace(/<(script|style)[\s\S]*?<\/\1>/gi, ' ').replace(/<\/(p|div|h[1-6]|li|tr|text:p|text:h|a:p)>|<br\s*\/?>/gi, '\n').replace(/<[^>]+>/g, ' '));
}

/** Keeps the words of an RTF file: control words and groups removed. */
export function stripRtf(rtf: string): string {
  return rtf
    .replace(/\\par[d]?/g, '\n')
    .replace(/\\'[0-9a-f]{2}/gi, ' ')
    .replace(/\{\\\*[^{}]*\}/g, '')
    .replace(/\\[a-z]+-?\d* ?/gi, '')
    .replace(/[{}]/g, '');
}

type ZipLoader = { loadAsync: (data: Buffer) => Promise<{ files: Record<string, { dir: boolean; async: (type: 'string') => Promise<string> }> }> };

/** Reads the named XML parts of an Office or OpenDocument file (a zip) and joins their words, parts in name order. */
async function zippedText(buffer: Buffer, wanted: RegExp, tagPattern: RegExp | null): Promise<string | null> {
  const zip = loadOptional('jszip') as ZipLoader | null;
  if (!zip) return null;
  const archive = await zip.loadAsync(buffer);
  const names = Object.keys(archive.files).filter((name) => !archive.files[name].dir && wanted.test(name)).sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
  const parts: string[] = [];
  for (const name of names) {
    const xml = await archive.files[name].async('string');
    parts.push(tagPattern ? [...xml.matchAll(tagPattern)].map((match) => decodeEntities(match[1])).join('\n') : stripMarkup(xml));
  }
  return parts.join('\n\n') || null;
}

/**
 * Pulls plain text out of an uploaded file for search, the assistant and reading on screen. Reads plain text, Markdown,
 * CSV, JSON, HTML, RTF, PDF, Word (docx and doc), PowerPoint (pptx), Excel (xlsx) and OpenDocument files. PDF, Word
 * and legacy Word need optional packages and are skipped when those are not installed. A scan or photo has no text.
 * A failure never blocks the upload.
 */
export async function extractText(buffer: Buffer, mimeType: string, fileName: string): Promise<string | null> {
  try {
    const extension = fileName.split('.').pop()?.toLowerCase() ?? '';
    if (mimeType === 'text/plain' || PLAIN_EXTENSIONS.has(extension) || mimeType === 'text/csv' || mimeType === 'text/markdown' || mimeType === 'application/json') return tidyText(buffer.toString('utf8')) || null;
    if (MARKUP_EXTENSIONS.has(extension) || mimeType === 'text/html' || mimeType === 'application/xml' || mimeType === 'text/xml') return tidyText(stripMarkup(buffer.toString('utf8'))) || null;
    if (extension === 'rtf' || mimeType === 'application/rtf' || mimeType === 'text/rtf') return tidyText(stripRtf(buffer.toString('latin1'))) || null;
    if (mimeType === 'application/pdf' || extension === 'pdf') {
      const parse = loadOptional('pdf-parse') as OptionalParser<{ text: string }> | { default?: OptionalParser<{ text: string }> } | null;
      const run = typeof parse === 'function' ? parse : parse?.default;
      if (!run) return null;
      return tidyText((await run(buffer)).text) || null;
    }
    if (mimeType === WORD_MIME || extension === 'docx') {
      const mammoth = loadOptional('mammoth') as { extractRawText?: (input: { buffer: Buffer }) => Promise<{ value: string }> } | null;
      if (!mammoth?.extractRawText) return null;
      return tidyText((await mammoth.extractRawText({ buffer })).value) || null;
    }
    if (extension === 'doc' || mimeType === 'application/msword') {
      const Extractor = loadOptional('word-extractor') as (new () => { extract: (input: Buffer) => Promise<{ getBody: () => string }> }) | null;
      if (!Extractor) return null;
      return tidyText((await new Extractor().extract(buffer)).getBody()) || null;
    }
    if (extension === 'pptx' || mimeType === PRESENTATION_MIME) return tidyText((await zippedText(buffer, /^ppt\/slides\/slide\d+\.xml$/, /<a:t[^>]*>([^<]*)<\/a:t>/g)) ?? '') || null;
    if (extension === 'xlsx' || mimeType === SPREADSHEET_MIME) return tidyText((await zippedText(buffer, /^xl\/sharedStrings\.xml$/, /<t[^>]*>([^<]*)<\/t>/g)) ?? '') || null;
    if (['odt', 'ods', 'odp'].includes(extension)) return tidyText((await zippedText(buffer, /^content\.xml$/, null)) ?? '') || null;
    return null;
  } catch {
    return null;
  }
}
