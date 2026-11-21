import type { AuditVisibilityCondition } from './audit.types';

/** Turns a stored multiple-choice answer (a JSON list) into its labels. */
export function parseAnswerList(value: string | null | undefined): string[] {
  if (!value) return [];
  try {
    const parsed = JSON.parse(value);
    return Array.isArray(parsed) ? parsed.map(String) : [];
  } catch {
    return [];
  }
}

interface ConditionalQuestion {
  id: string;
  answerType: string;
  visibleWhen: AuditVisibilityCondition | null;
}

/** True when the answer given satisfies a "show when" condition. */
export function conditionMet(condition: AuditVisibilityCondition, answerType: string, value: string | null | undefined): boolean {
  if (!value) return false;
  return answerType === 'MULTIPLE_CHOICE' ? parseAnswerList(value).includes(condition.value) : value === condition.value;
}

/**
 * The ids of questions that should be shown, given the answers so far. A question that
 * depends on a hidden question is hidden too, so a whole branch disappears together.
 * The server and the screen both use this, so they always agree on what was asked.
 */
export function visibleQuestionIds(questions: ConditionalQuestion[], valueOf: (questionId: string) => string | null | undefined): Set<string> {
  const byId = new Map(questions.map((question) => [question.id, question]));
  const visible = new Set<string>();
  const resolved = new Map<string, boolean>();
  const isVisible = (question: ConditionalQuestion, depth = 0): boolean => {
    const known = resolved.get(question.id);
    if (known !== undefined) return known;
    let result = true;
    const condition = question.visibleWhen;
    if (condition) {
      const parent = byId.get(condition.questionId);
      result = !!parent && depth < 50 && isVisible(parent, depth + 1) && conditionMet(condition, parent.answerType, valueOf(parent.id));
    }
    resolved.set(question.id, result);
    return result;
  };
  for (const question of questions) if (isVisible(question)) visible.add(question.id);
  return visible;
}
