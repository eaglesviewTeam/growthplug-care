import type { CqcRating } from './enums.types';
import { DEFAULT_CQC_SCORING_RULES, type CqcScoringRules, type FrameworkQuestion, type ItemScore, type QuestionResponse } from './cqc-scoring.types';

const asNumber = (value: unknown): number | null => (typeof value === 'number' && Number.isFinite(value) ? value : null);
const roundTo = (value: number) => Math.round(value * 10) / 10;

/**
 * Reads stored questions, which may be plain text (written before points existed) or full question objects. Blank
 * questions are dropped.
 */
export function normaliseQuestions(stored: unknown): FrameworkQuestion[] {
  if (!Array.isArray(stored)) return [];
  return stored
    .map((entry): FrameworkQuestion => {
      if (typeof entry === 'string') return { text: entry, yesPoints: null, noPoints: null, evidencePoints: null, evidenceRequirement: null };
      const value = (entry ?? {}) as Record<string, unknown>;
      return {
        text: String(value['text'] ?? ''),
        yesPoints: asNumber(value['yesPoints']),
        noPoints: asNumber(value['noPoints']),
        evidencePoints: asNumber(value['evidencePoints']),
        evidenceRequirement: typeof value['evidenceRequirement'] === 'string' && value['evidenceRequirement'] ? value['evidenceRequirement'] : null,
      };
    })
    .filter((question) => question.text.trim().length > 0);
}

/** Reads stored answers, one per question. Missing answers are empty. */
export function normaliseResponses(stored: unknown, count: number): QuestionResponse[] {
  const list = Array.isArray(stored) ? stored : [];
  return Array.from({ length: count }, (_, index) => {
    const value = (list[index] ?? {}) as Record<string, unknown>;
    const answer = value['answer'];
    return {
      answer: answer === 'YES' || answer === 'NO' || answer === 'NOT_APPLICABLE' ? answer : null,
      comment: typeof value['comment'] === 'string' && value['comment'] ? value['comment'] : null,
      evidenceIds: Array.isArray(value['evidenceIds']) ? value['evidenceIds'].map(String) : [],
      links: Array.isArray(value['links']) ? (value['links'] as Array<Record<string, unknown>>).filter((entry) => typeof entry?.['url'] === 'string').map((entry) => ({ title: String(entry['title'] ?? entry['url']), url: String(entry['url']) })) : [],
    };
  });
}

/** Splits text kept one entry per line, such as expected outcomes or required evidence, into its lines. */
export const linesOf = (text: string | null | undefined): string[] => (text ?? '').split('\n').map((line) => line.trim()).filter(Boolean);

/** The rating a percentage earns under the scoring bands. */
export function ratingFromPercent(score: number, rules: CqcScoringRules = DEFAULT_CQC_SCORING_RULES): CqcRating {
  if (score > rules.outstandingAbovePercent) return 'OUTSTANDING';
  if (score >= rules.goodFromPercent) return 'GOOD';
  if (score >= rules.requiresImprovementFromPercent) return 'REQUIRES_IMPROVEMENT';
  return 'INADEQUATE';
}

/** The points a question carries: its own, or the defaults from the rules. */
export function questionPoints(question: FrameworkQuestion, rules: CqcScoringRules = DEFAULT_CQC_SCORING_RULES) {
  return {
    yes: question.yesPoints ?? rules.defaultYesPoints,
    no: question.noPoints ?? rules.defaultNoPoints,
    evidence: question.evidencePoints ?? rules.defaultEvidencePoints,
  };
}

/**
 * Scores one item. A Yes earns its points, plus the evidence points when evidence is attached; a No earns its (usually
 * zero) points; Not applicable is left out of both what was earned and what was available.
 */
export function scoreItem(questions: FrameworkQuestion[], responses: QuestionResponse[], rules: CqcScoringRules = DEFAULT_CQC_SCORING_RULES): ItemScore {
  let earned = 0;
  let available = 0;
  let answered = 0;
  let notApplicable = 0;
  let yesWithoutEvidence = 0;
  questions.forEach((question, index) => {
    const response = responses[index];
    if (!response?.answer) return;
    answered++;
    if (response.answer === 'NOT_APPLICABLE') { notApplicable++; return; }
    const points = questionPoints(question, rules);
    available += Math.max(points.yes, points.no) + points.evidence;
    if (response.answer === 'YES') {
      earned += points.yes;
      if (response.evidenceIds.length || response.links?.length) earned += points.evidence;
      else yesWithoutEvidence++;
    } else earned += points.no;
  });
  const score = available > 0 ? roundTo((earned / available) * 100) : null;
  return {
    score,
    earned,
    available,
    rating: score === null ? null : ratingFromPercent(score, rules),
    questionsTotal: questions.length,
    questionsAnswered: answered,
    questionsNotApplicable: notApplicable,
    yesWithoutEvidence,
  };
}
