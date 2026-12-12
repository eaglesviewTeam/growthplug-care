import type { AssessmentDefinition } from './care.types';
import { WORDING_LIMITS, type AssessmentWording } from './assessment-wording.types';

/** The tool with the home's words laid over it. Points, bands and review days are never touched. */
export function applyAssessmentWording(definition: AssessmentDefinition, wording: AssessmentWording | null | undefined): AssessmentDefinition {
  if (!wording || definition.freeForm) return definition;
  return {
    ...definition,
    description: wording.description?.trim() || definition.description,
    questions: definition.questions.map((question) => {
      const change = wording.questions?.[question.id];
      if (!change) return question;
      const options = question.options.map((option, index) => ({ ...option, label: change.options?.[index]?.trim() || option.label }));
      return { ...question, label: change.label?.trim() || question.label, options };
    }),
  };
}

/** Reasons the wording cannot be saved. An empty list means it is fine. */
export function assessmentWordingProblems(definition: AssessmentDefinition, wording: AssessmentWording): string[] {
  const problems: string[] = [];
  if (definition.freeForm) return ['This assessment has no questions to reword.'];
  if (wording.description !== undefined && wording.description.trim().length > WORDING_LIMITS.description) problems.push(`The description can be up to ${WORDING_LIMITS.description} characters.`);
  for (const [id, change] of Object.entries(wording.questions ?? {})) {
    const question = definition.questions.find((entry) => entry.id === id);
    if (!question) {
      problems.push(`There is no question "${id}" on this assessment.`);
      continue;
    }
    if (change.label !== undefined && (change.label.trim().length < 2 || change.label.trim().length > WORDING_LIMITS.question)) problems.push(`The question "${question.label}" needs 2 to ${WORDING_LIMITS.question} characters.`);
    if (change.options === undefined) continue;
    if (change.options.length !== question.options.length) {
      problems.push(`"${question.label}" must keep its ${question.options.length} answers. You can change the words, not how many there are.`);
      continue;
    }
    const cleaned = change.options.map((label) => label.trim());
    if (cleaned.some((label) => !label || label.length > WORDING_LIMITS.option)) problems.push(`Each answer for "${question.label}" needs 1 to ${WORDING_LIMITS.option} characters.`);
    if (new Set(cleaned.map((label) => label.toLowerCase())).size !== cleaned.length) problems.push(`The answers for "${question.label}" must all be different.`);
  }
  return problems;
}

/** The wording without anything that matches the built-in words, so "customised" means something. Null when nothing differs. */
export function trimAssessmentWording(definition: AssessmentDefinition, wording: AssessmentWording): AssessmentWording | null {
  const questions: NonNullable<AssessmentWording['questions']> = {};
  for (const question of definition.questions) {
    const change = wording.questions?.[question.id];
    if (!change) continue;
    const label = change.label?.trim();
    const options = change.options?.map((entry) => entry.trim());
    const labelChanged = !!label && label !== question.label;
    const optionsChanged = !!options && options.some((entry, index) => entry !== question.options[index]?.label);
    if (labelChanged || optionsChanged) questions[question.id] = { ...(labelChanged ? { label } : {}), ...(optionsChanged ? { options } : {}) };
  }
  const description = wording.description?.trim();
  const descriptionChanged = !!description && description !== definition.description;
  if (!descriptionChanged && !Object.keys(questions).length) return null;
  return { ...(descriptionChanged ? { description } : {}), ...(Object.keys(questions).length ? { questions } : {}) };
}
