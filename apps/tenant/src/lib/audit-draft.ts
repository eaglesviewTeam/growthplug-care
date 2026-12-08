import { FIXED_ANSWER_OPTIONS, RATING_SCALE_LABELS, RATING_SCALE_MAX, type AuditSectionView, type AuditTemplateView } from '@growthplug-care/shared-types';
import type { ConditionTarget, QuestionDraft, SectionDraft, TemplateDraft } from '../interfaces/audit.interface';

let counter = 0;
export const newKey = () => `draft-${++counter}`;

export function blankQuestion(): QuestionDraft {
  return { key: newKey(), text: '', guidance: '', answerType: 'YES_NO', required: true, weight: 1, isCritical: false, evidenceRequired: false, commentRequiredOnFail: true, triggersFinding: true, options: [], visibleWhenKey: '', visibleWhenValue: '' };
}

export function blankTemplate(): TemplateDraft {
  return { name: '', description: '', category: '', passMark: 80, auditType: 'ANY', sections: [{ key: newKey(), title: 'Section 1', questions: [blankQuestion()] }] };
}

export function toDraft(template: AuditTemplateView): TemplateDraft {
  return {
    name: template.name,
    description: template.description ?? '',
    category: template.category ?? '',
    passMark: template.passMark,
    auditType: template.auditType ?? 'ANY',
    sections: template.sections.map((section: AuditSectionView): SectionDraft => ({
      key: section.id,
      title: section.title,
      questions: section.questions.map((question) => ({
        ...question,
        key: question.id,
        guidance: question.guidance ?? '',
        options: question.options ?? [],
        visibleWhenKey: question.visibleWhen?.questionId ?? '',
        visibleWhenValue: question.visibleWhen?.value ?? '',
      })),
    })),
  };
}

/** The payload the API expects; choices are only sent for choice questions. */
export function toPayload(draft: TemplateDraft) {
  // The API refers to an earlier question by its position in the template (1 = first).
  const positions = new Map(draft.sections.flatMap((section) => section.questions).map((question, index) => [question.key, index + 1]));
  return {
    name: draft.name.trim(),
    description: draft.description.trim() || undefined,
    category: draft.category.trim() || undefined,
    passMark: draft.passMark,
    auditType: draft.auditType,
    sections: draft.sections.map((section) => ({
      title: section.title.trim(),
      questions: section.questions.map((question) => ({
        text: question.text.trim(),
        guidance: question.guidance.trim() || undefined,
        answerType: question.answerType,
        required: question.required,
        weight: question.weight,
        isCritical: question.isCritical,
        evidenceRequired: question.evidenceRequired,
        commentRequiredOnFail: question.commentRequiredOnFail,
        triggersFinding: question.triggersFinding,
        options: question.answerType === 'SINGLE_CHOICE' || question.answerType === 'MULTIPLE_CHOICE' ? question.options : undefined,
        visibleWhenPosition: question.visibleWhenKey ? positions.get(question.visibleWhenKey) : undefined,
        visibleWhenValue: question.visibleWhenKey ? question.visibleWhenValue : undefined,
      })),
    })),
  };
}

export function draftProblem(draft: TemplateDraft): string | null {
  if (draft.name.trim().length < 3) return 'Give the template a name.';
  const seen = new Set<string>();
  for (const section of draft.sections) {
    if (section.title.trim().length < 2) return 'Every section needs a title.';
    for (const question of section.questions) {
      if (question.text.trim().length < 3) return `A question in “${section.title}” has no wording yet.`;
      if (question.visibleWhenKey && !seen.has(question.visibleWhenKey)) return `“${question.text.trim()}” depends on a question that is no longer before it. Change or clear its “only ask when” setting.`;
      if (question.visibleWhenKey && !question.visibleWhenValue) return `Choose which answer reveals “${question.text.trim()}”.`;
      seen.add(question.key);
    }
  }
  return null;
}

/** The answers a question can be conditioned on: the fixed options, the choices, or the rating values. */
export function conditionAnswers(target: { answerType: string; options: Array<{ label: string }> }): Array<{ value: string; label: string }> {
  const fixed = FIXED_ANSWER_OPTIONS[target.answerType as keyof typeof FIXED_ANSWER_OPTIONS];
  if (fixed) return fixed.map((option) => ({ value: option.value, label: option.label }));
  if (target.answerType === 'RATING_SCALE') return Array.from({ length: RATING_SCALE_MAX }, (_, index) => ({ value: String(index + 1), label: `${index + 1} – ${RATING_SCALE_LABELS[index + 1]}` }));
  return target.options.filter((option) => option.label).map((option) => ({ value: option.label, label: option.label }));
}

/** The questions that come before `key` in the template, numbered as the auditor will see them. */
export function targetsBefore(draft: TemplateDraft, key: string): ConditionTarget[] {
  const flat = draft.sections.flatMap((section) => section.questions);
  const position = flat.findIndex((question) => question.key === key);
  return flat.slice(0, Math.max(0, position)).map((question, index) => ({ key: question.key, number: index + 1, text: question.text, answerType: question.answerType, options: question.options }));
}
