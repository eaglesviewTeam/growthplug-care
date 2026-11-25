const REPORT_WORDS = /\b(report|briefing|summary for (the )?(board|directors?|management))\b/i;
const DRAFT_VERBS = /\b(draft|generate|write|prepare|produce|create|compile)\b/i;

/** True when the person is asking for a report to be written, so the answer is labelled as a draft. */
export function isDraftReportRequest(question: string): boolean {
  return REPORT_WORDS.test(question) && DRAFT_VERBS.test(question);
}
