import { CARE_FORM_LIMITS, type CareFormAnswer, type CareFormAnswers, type CareFormDefinition, type CareQuestion } from './care-form.types';

const CHOICE_TYPES = ['SINGLE_CHOICE', 'MULTIPLE_CHOICE'];
const DATE_ONLY = /^\d{4}-\d{2}-\d{2}$/;

export function allQuestions(definition: CareFormDefinition): CareQuestion[] {
  return definition.sections.flatMap((section) => section.questions);
}

/** What stops a form being published, in words the person building it can act on. */
export function definitionProblems(definition: CareFormDefinition): string[] {
  const problems: string[] = [];
  const sections = definition?.sections ?? [];
  if (!sections.length) return ['Add at least one section.'];
  if (sections.length > CARE_FORM_LIMITS.sections) problems.push(`A form can have at most ${CARE_FORM_LIMITS.sections} sections.`);
  const earlier = new Set<string>();
  const seen = new Set<string>();
  for (const section of sections) {
    if (!section.title?.trim()) problems.push('Every section needs a title.');
    if (!section.questions?.length) problems.push(`"${section.title || 'Untitled'}" has no questions.`);
    if ((section.questions?.length ?? 0) > CARE_FORM_LIMITS.questionsPerSection) problems.push(`"${section.title}" has too many questions.`);
    for (const question of section.questions ?? []) {
      const name = question.label?.trim() || 'Untitled question';
      if (!question.label?.trim()) problems.push('Every question needs wording.');
      if (!question.id || seen.has(question.id)) problems.push(`"${name}" has a missing or repeated identifier.`);
      seen.add(question.id);
      if (CHOICE_TYPES.includes(question.type)) {
        const options = (question.options ?? []).map((option) => option.trim()).filter(Boolean);
        if (options.length < 2) problems.push(`"${name}" needs at least two choices.`);
        if (new Set(options).size !== options.length) problems.push(`"${name}" repeats a choice.`);
        if (options.length > CARE_FORM_LIMITS.options) problems.push(`"${name}" has too many choices.`);
      }
      if (question.showWhen && !earlier.has(question.showWhen.questionId)) problems.push(`"${name}" depends on a question that does not come before it.`);
      earlier.add(question.id);
    }
  }
  return [...new Set(problems)];
}

function matches(answer: CareFormAnswer | undefined, expected: string): boolean {
  if (typeof answer === 'boolean') return (answer ? 'Yes' : 'No') === expected;
  if (Array.isArray(answer)) return answer.includes(expected);
  return answer !== undefined && String(answer) === expected;
}

/** The questions that apply given the answers so far; hidden questions hide their dependants too. */
export function visibleQuestions(definition: CareFormDefinition, answers: CareFormAnswers): CareQuestion[] {
  const shown = new Set<string>();
  return allQuestions(definition).filter((question) => {
    const rule = question.showWhen;
    const visible = !rule || (shown.has(rule.questionId) && matches(answers[rule.questionId], rule.equals));
    if (visible) shown.add(question.id);
    return visible;
  });
}

export function isBlankAnswer(value: CareFormAnswer | undefined): boolean {
  if (value === undefined || value === null) return true;
  if (Array.isArray(value)) return value.length === 0;
  return typeof value === 'string' && !value.trim();
}

function typeProblem(question: CareQuestion, value: CareFormAnswer): string | null {
  const options = question.options ?? [];
  switch (question.type) {
    case 'NUMBER':
      return typeof value === 'number' && Number.isFinite(value) ? null : 'needs a number';
    case 'YES_NO':
      return typeof value === 'boolean' ? null : 'needs yes or no';
    case 'DATE':
      return typeof value === 'string' && DATE_ONLY.test(value) && !Number.isNaN(Date.parse(value)) ? null : 'needs a date';
    case 'SINGLE_CHOICE':
      return typeof value === 'string' && options.includes(value) ? null : 'needs one of the choices';
    case 'MULTIPLE_CHOICE':
      return Array.isArray(value) && value.every((item) => options.includes(item)) ? null : 'has an unknown choice';
    default: {
      const limit = question.type === 'SHORT_TEXT' ? CARE_FORM_LIMITS.shortAnswer : CARE_FORM_LIMITS.longAnswer;
      if (typeof value !== 'string') return 'needs text';
      return value.length <= limit ? null : `is longer than ${limit} characters`;
    }
  }
}

export function answerProblems(definition: CareFormDefinition, answers: CareFormAnswers): string[] {
  return visibleQuestions(definition, answers).flatMap((question) => {
    const value = answers[question.id];
    if (isBlankAnswer(value)) return question.required ? [`"${question.label}" must be answered.`] : [];
    const problem = typeProblem(question, value);
    return problem ? [`"${question.label}" ${problem}.`] : [];
  });
}

/** Keeps only answers to questions that are actually asked, so hidden or unknown keys are never stored. */
export function cleanAnswers(definition: CareFormDefinition, answers: CareFormAnswers): CareFormAnswers {
  const kept: CareFormAnswers = {};
  for (const question of visibleQuestions(definition, answers)) {
    const value = answers[question.id];
    if (!isBlankAnswer(value)) kept[question.id] = typeof value === 'string' ? value.trim() : value;
  }
  return kept;
}

export function answerText(value: CareFormAnswer | undefined): string {
  if (isBlankAnswer(value)) return 'Not answered';
  if (typeof value === 'boolean') return value ? 'Yes' : 'No';
  return Array.isArray(value) ? value.join(', ') : String(value);
}
