import { BadRequestException } from '@nestjs/common';
import { CARE_FORM_LIMITS, CARE_QUESTION_TYPES, type CareFormDefinition, type CareQuestionType } from '@growthplug-care/shared-types';

const text = (value: unknown, limit: number): string => (typeof value === 'string' ? value.slice(0, limit) : '');

/** Rebuilds a submitted definition from the known fields only, so nothing else reaches the database. */
export function readDefinition(input: unknown): CareFormDefinition {
  const sections = (input as CareFormDefinition | null)?.sections;
  if (!Array.isArray(sections) || sections.length > CARE_FORM_LIMITS.sections) throw new BadRequestException('That form could not be read.');
  return {
    sections: sections.map((section) => {
      if (!Array.isArray(section?.questions) || section.questions.length > CARE_FORM_LIMITS.questionsPerSection) throw new BadRequestException('A section could not be read.');
      return {
        id: text(section.id, 80),
        title: text(section.title, CARE_FORM_LIMITS.label),
        questions: section.questions.map((question) => {
          if (!(CARE_QUESTION_TYPES as readonly string[]).includes(question?.type)) throw new BadRequestException('A question has an unknown answer type.');
          const choices = question.type === 'SINGLE_CHOICE' || question.type === 'MULTIPLE_CHOICE';
          return {
            id: text(question.id, 80),
            label: text(question.label, CARE_FORM_LIMITS.label),
            ...(question.help ? { help: text(question.help, CARE_FORM_LIMITS.label) } : {}),
            type: question.type as CareQuestionType,
            required: question.required === true,
            ...(choices ? { options: (Array.isArray(question.options) ? question.options : []).slice(0, CARE_FORM_LIMITS.options).map((option) => text(option, 120).trim()).filter(Boolean) } : {}),
            ...(question.showWhen?.questionId ? { showWhen: { questionId: text(question.showWhen.questionId, 80), equals: text(question.showWhen.equals, 120) } } : {}),
          };
        }),
      };
    }),
  };
}

/** A home's own copy replaces the organisation form with the same key. */
export function effectiveForms<T extends { key: string; careHomeId: string | null }>(forms: T[], careHomeId: string | null): T[] {
  const chosen = new Map<string, T>();
  for (const form of forms) {
    if (form.careHomeId === null) {
      if (!chosen.has(form.key)) chosen.set(form.key, form);
    } else if (form.careHomeId === careHomeId) chosen.set(form.key, form);
  }
  return [...chosen.values()];
}
