/** One piece of a policy shown on screen. */
export type PolicyTextBlock =
  | { kind: 'heading'; text: string }
  | { kind: 'paragraph'; text: string }
  | { kind: 'list'; items: string[] };

const BULLET = /^(?:[•●▪◦·*–-]|\d{1,2}[.)]|\(?[a-z][.)])\s+(.*)$/;
const TERMINAL = /[.!?:]["')\]]?$/;

const wordsOf = (line: string) => line.split(/\s+/).filter(Boolean);

function looksLikeHeading(line: string, wrapWidth: number): boolean {
  if (line.length > 80 || line.length > wrapWidth * 0.65 || /[.,;!?]$/.test(line)) return false;
  const words = wordsOf(line);
  if (!words.length || words.length > 10) return false;
  if (/^\d+(\.\d+)*[.)]?\s+\S/.test(line) && !BULLET.test(line)) return true;
  if (line === line.toUpperCase() && /[A-Z]{3}/.test(line)) return true;
  return words.filter((word) => word.length > 3).every((word) => /^[A-Z]/.test(word)) && /^[A-Z]/.test(line);
}

/** Joins wrapped lines, mending a word split by a hyphen at the end of a line. */
function joinLines(lines: string[]): string {
  return lines.reduce((text, line) => (!text ? line : /[a-z]-$/.test(text) && /^[a-z]/.test(line) ? `${text.slice(0, -1)}${line}` : `${text} ${line}`), '');
}

/**
 * Turns text pulled out of a PDF or Word file, where every printed line is its own line, into headings, paragraphs and
 * lists that read well. Page numbers and a footer repeated on every page are dropped. It only changes how the words are
 * laid out, never the words themselves.
 */
export function formatPolicyText(raw: string): PolicyTextBlock[] {
  const lines = raw.replace(/\r/g, '').split('\n').map((line) => line.replace(/\s+/g, ' ').trim());
  const counts = new Map<string, number>();
  for (const line of lines) if (line.length > 10) counts.set(line, (counts.get(line) ?? 0) + 1);
  const kept = lines.filter((line) => !/^(page )?\d{1,3}$/i.test(line) && (counts.get(line) ?? 0) < 3);

  const lengths = kept.filter(Boolean).map((line) => line.length).sort((a, b) => a - b);
  const wrapWidth = Math.max(40, lengths[Math.floor(lengths.length * 0.9)] ?? 80);

  const blocks: PolicyTextBlock[] = [];
  let paragraph: string[] = [];
  let list: string[] | null = null;
  let lastItemLength = 0;

  const flushParagraph = () => { if (paragraph.length) blocks.push({ kind: 'paragraph', text: joinLines(paragraph) }); paragraph = []; };
  const flushList = () => { if (list) blocks.push({ kind: 'list', items: list }); list = null; };
  const flush = () => { flushParagraph(); flushList(); };

  for (const line of kept) {
    if (!line) { flush(); continue; }
    const bullet = BULLET.exec(line);
    if (bullet) {
      flushParagraph();
      list = list ?? [];
      list.push(bullet[1]);
      lastItemLength = line.length;
      continue;
    }
    // A wrapped second line of a list item belongs to that item.
    if (list && lastItemLength >= wrapWidth * 0.75) {
      list[list.length - 1] = joinLines([list[list.length - 1], line]);
      lastItemLength = line.length;
      continue;
    }
    flushList();
    if (!paragraph.length && looksLikeHeading(line, wrapWidth)) { blocks.push({ kind: 'heading', text: line }); continue; }
    paragraph.push(line);
    // A short line that ends a sentence ends the paragraph.
    if (line.length < wrapWidth * 0.7 && TERMINAL.test(line)) flushParagraph();
  }
  flush();
  return blocks;
}
