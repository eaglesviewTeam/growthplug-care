import {
  CHOICE_ANSWER_TYPES,
  FIXED_ANSWER_OPTIONS,
  RATING_SCALE_MAX,
  parseAnswerList,
  SCORED_ANSWER_TYPES,
  type AuditAnswerType,
  type AuditChoiceOption,
  type AuditResult,
} from '@growthplug-care/shared-types';

export interface ScorableQuestion {
  id: string;
  answerType: AuditAnswerType;
  weight: number;
  isCritical: boolean;
  options: AuditChoiceOption[] | null;
}

export interface AuditScoreResult {
  /** Whole percentage of the available points earned. */
  score: number;
  earned: number;
  possible: number;
  criticalFailures: number;
  result: AuditResult;
}

export function isScored(question: Pick<ScorableQuestion, 'answerType' | 'weight'>): boolean {
  return SCORED_ANSWER_TYPES.includes(question.answerType) && question.weight > 0;
}

/**
 * The share of a question's points an answer earns, 0 to 1. Returns null when the
 * answer carries no score: not answered, "not applicable", or an unscored type.
 */
export function scoreAnswer(question: Pick<ScorableQuestion, 'answerType' | 'options'>, value: string | null | undefined): number | null {
  if (value === null || value === undefined || value === '') return null;
  const fixed = FIXED_ANSWER_OPTIONS[question.answerType];
  if (fixed) return fixed.find((option) => option.value === value)?.score ?? null;
  if (question.answerType === 'RATING_SCALE') {
    const rating = Number(value);
    return Number.isInteger(rating) && rating >= 1 && rating <= RATING_SCALE_MAX ? (rating - 1) / (RATING_SCALE_MAX - 1) : null;
  }
  if (!CHOICE_ANSWER_TYPES.includes(question.answerType)) return null;
  const options = question.options ?? [];
  if (question.answerType === 'SINGLE_CHOICE') {
    const match = options.find((option) => option.label === value);
    return match ? match.score / 100 : null;
  }
  const picked = parseMultiple(value);
  const total = options.filter((option) => picked.includes(option.label)).reduce((sum, option) => sum + option.score, 0);
  return Math.min(100, total) / 100;
}

export const parseMultiple = (value: string): string[] => parseAnswerList(value);

/**
 * Weighted score across answered, scored questions. A "not applicable" answer drops
 * out of both sides. One failed critical question fails the audit whatever the score.
 */
export function computeAuditScore(
  questions: ScorableQuestion[],
  answers: Array<{ questionId: string; score: number | null }>,
  passMark: number,
): AuditScoreResult {
  const byQuestion = new Map(answers.map((answer) => [answer.questionId, answer.score]));
  let earned = 0;
  let possible = 0;
  let criticalFailures = 0;
  for (const question of questions) {
    if (!isScored(question)) continue;
    const score = byQuestion.get(question.id);
    if (score === null || score === undefined) continue;
    earned += score * question.weight;
    possible += question.weight;
    if (question.isCritical && score < 1) criticalFailures++;
  }
  const percentage = possible === 0 ? 0 : Math.round((earned / possible) * 100);
  return { score: percentage, earned, possible, criticalFailures, result: percentage >= passMark && criticalFailures === 0 ? 'PASS' : 'FAIL' };
}
