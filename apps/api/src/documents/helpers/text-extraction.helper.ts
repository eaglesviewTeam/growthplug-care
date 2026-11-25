import { EXTRACTED_TEXT_LIMIT } from '../constants/document.constants';

const WORD_MIME = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';

type OptionalParser<Result> = (buffer: Buffer) => Promise<Result>;

/** Loads an optional parser by name so the build never depends on it being installed. */
function loadOptional(name: string): unknown {
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    return require(name);
  } catch {
    return null;
  }
}

/** Collapses whitespace and cuts the text to the stored limit. */
export function tidyText(text: string): string {
  return text.replace(/\r/g, '').replace(/[ \t]+/g, ' ').replace(/\n{3,}/g, '\n\n').trim().slice(0, EXTRACTED_TEXT_LIMIT);
}

/**
 * Pulls plain text out of an uploaded file for search and the assistant. Plain text is always read;
 * PDF and Word need the optional `pdf-parse` and `mammoth` packages and are skipped when those are not
 * installed. A failure never blocks the upload.
 */
export async function extractText(buffer: Buffer, mimeType: string, fileName: string): Promise<string | null> {
  try {
    const extension = fileName.split('.').pop()?.toLowerCase() ?? '';
    if (mimeType === 'text/plain' || extension === 'txt') return tidyText(buffer.toString('utf8')) || null;
    if (mimeType === 'application/pdf') {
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
    return null;
  } catch {
    return null;
  }
}
