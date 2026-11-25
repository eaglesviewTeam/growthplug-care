export const LOCAL_INTENTS = ['DRAFT_REPORT', 'OVERDUE_ACTIONS', 'RECURRING_FINDINGS', 'SUGGEST_ACTIONS', 'FINDINGS', 'REQUIREMENT', 'SCORE', 'SUMMARISE_DOCUMENT', 'INCIDENTS', 'SEARCH'] as const;
export type LocalIntent = (typeof LOCAL_INTENTS)[number];

/**
 * Picks what the person wants from the words they used. The order matters: the more specific
 * questions are checked first, and anything unrecognised becomes a policy search.
 */
export function detectIntent(question: string, isDraftReport: boolean): LocalIntent {
  const text = question.toLowerCase();
  if (isDraftReport) return 'DRAFT_REPORT';
  if (/\bsuggest|recommend|what (should|could) we do|corrective action ideas?\b/.test(text)) return 'SUGGEST_ACTIONS';
  if (/\boverdue\b|\blate (action|task)s?\b|\bactions? (that are )?(late|behind)\b/.test(text)) return 'OVERDUE_ACTIONS';
  if (/\brecurr|\brepeat|\bkeep(s)? (coming|happening)|\bagain and again\b/.test(text)) return 'RECURRING_FINDINGS';
  if (/\bfindings?\b/.test(text)) return 'FINDINGS';
  if (/\bincidents?\b|\bcomplaints?\b/.test(text)) return 'INCIDENTS';
  if (/\bcompliance (score|position|status)\b|\bhow (are|is) (we|the home|our homes?) doing\b/.test(text)) return 'SCORE';
  if (/\brequirements?\b|\bregulation\b|\bstandard\b/.test(text)) return 'REQUIREMENT';
  if (/\bsummari[sz]e\b|\bsummary of\b|\bexplain (the )?(policy|procedure|document)\b/.test(text)) return 'SUMMARISE_DOCUMENT';
  return 'SEARCH';
}

/** The first few sentences of a text, as a plain summary when no AI model is available. */
export function leadSentences(text: string, count: number): string[] {
  const sentences = text.replace(/\s+/g, ' ').match(/[^.!?]+[.!?]+/g) ?? [];
  return sentences.map((sentence) => sentence.trim()).filter((sentence) => sentence.length > 20).slice(0, count);
}
