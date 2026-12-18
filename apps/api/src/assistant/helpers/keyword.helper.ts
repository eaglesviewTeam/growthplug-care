const STOP_WORDS = new Set([
  'a', 'an', 'the', 'and', 'or', 'of', 'to', 'in', 'on', 'for', 'with', 'about', 'what', 'which', 'who', 'how', 'is', 'are', 'was', 'were', 'do', 'does', 'did',
  'we', 'our', 'us', 'i', 'my', 'me', 'you', 'your', 'it', 'its', 'this', 'that', 'these', 'those', 'please', 'can', 'could', 'should', 'would', 'any', 'all', 'there',
  'find', 'search', 'show', 'tell', 'give', 'get', 'policy', 'policies', 'procedure', 'procedures', 'document', 'documents', 'cover', 'covers', 'say', 'says', 'from', 'have', 'has', 'when', 'where',
]);

/** The words in a question worth searching for. */
export function extractKeywords(question: string): string[] {
  const words: string[] = question.toLowerCase().match(/[a-z0-9][a-z0-9'-]*/g) ?? [];
  return [...new Set(words.filter((word) => word.length > 2 && !STOP_WORDS.has(word)))];
}

/** A short piece of text around the first keyword found, for showing why a document matched. */
export function excerptAround(text: string, keywords: string[], length: number): string {
  const flat = text.replace(/\s+/g, ' ').trim();
  if (!flat) return '';
  const lower = flat.toLowerCase();
  const positions = keywords.map((keyword) => lower.indexOf(keyword)).filter((position) => position >= 0);
  const start = positions.length ? Math.max(0, Math.min(...positions) - Math.floor(length / 4)) : 0;
  const slice = flat.slice(start, start + length);
  return `${start > 0 ? '…' : ''}${slice}${start + length < flat.length ? '…' : ''}`;
}
