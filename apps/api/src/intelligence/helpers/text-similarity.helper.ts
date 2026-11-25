const STOP_WORDS = new Set([
  'the', 'and', 'for', 'with', 'that', 'this', 'from', 'are', 'was', 'were', 'has', 'have', 'been', 'will', 'shall', 'must', 'should', 'may', 'can',
  'not', 'all', 'any', 'each', 'into', 'than', 'then', 'their', 'there', 'they', 'them', 'you', 'your', 'our', 'its', 'also', 'such', 'who', 'which',
  'when', 'where', 'what', 'how', 'per', 'out', 'use', 'used', 'using', 'pdf', 'doc', 'docx', 'xls', 'xlsx', 'csv', 'txt', 'jpg', 'jpeg', 'png', 'copy', 'final', 'version', 'scan',
]);

/** Light stemming so "records" matches "record" and "training" matches "train". */
function stem(word: string): string {
  if (word.length > 5 && word.endsWith('ing')) return word.slice(0, -3);
  if (word.length > 4 && word.endsWith('ies')) return `${word.slice(0, -3)}y`;
  if (word.length > 4 && word.endsWith('es')) return word.slice(0, -2);
  if (word.length > 3 && word.endsWith('s') && !word.endsWith('ss')) return word.slice(0, -1);
  if (word.length > 4 && word.endsWith('ed')) return word.slice(0, -2);
  return word;
}

/** Lower-case word stems, without very common words and file extensions. */
export function tokenize(text: string | null | undefined): string[] {
  if (!text) return [];
  return text
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter((word) => word.length >= 3 && !STOP_WORDS.has(word) && !/^\d+$/.test(word))
    .map(stem);
}

export function tokenSet(...texts: Array<string | null | undefined>): Set<string> {
  return new Set(texts.flatMap((text) => tokenize(text)));
}

export interface OverlapResult {
  /** Share of the candidate's words found in the text, 0 to 1. */
  score: number;
  matched: string[];
}

/**
 * How much of a short candidate (such as a requirement title) is covered by a longer text.
 * A single-word candidate needs that one word; longer ones need at least two matches.
 */
export function coverage(text: Set<string>, candidate: Set<string>): OverlapResult {
  if (!candidate.size) return { score: 0, matched: [] };
  const matched = [...candidate].filter((word) => text.has(word));
  if (candidate.size > 1 && matched.length < 2) return { score: 0, matched: [] };
  return { score: matched.length / candidate.size, matched };
}
