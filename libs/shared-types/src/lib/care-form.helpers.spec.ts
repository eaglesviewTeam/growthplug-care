import { answerProblems, cleanAnswers, definitionProblems, visibleQuestions } from './care-form.helpers';
import { DEFAULT_CARE_FORMS } from './care-form-defaults.constants';
import type { CareFormDefinition } from './care-form.types';

const definition: CareFormDefinition = {
  sections: [
    {
      id: 's1',
      title: 'Mobility',
      questions: [
        { id: 'aid', label: 'Uses a mobility aid?', type: 'YES_NO', required: true },
        { id: 'which', label: 'Which aid?', type: 'SINGLE_CHOICE', required: true, options: ['Frame', 'Stick'], showWhen: { questionId: 'aid', equals: 'Yes' } },
      ],
    },
  ],
};

describe('care form helpers', () => {
  it('asks a dependent question only when the earlier answer matches', () => {
    expect(visibleQuestions(definition, { aid: false }).map((question) => question.id)).toEqual(['aid']);
    expect(answerProblems(definition, { aid: false })).toEqual([]);
    expect(answerProblems(definition, { aid: true })).toEqual(['"Which aid?" must be answered.']);
  });

  it('refuses wrong types and drops answers to questions that are not asked', () => {
    expect(answerProblems(definition, { aid: true, which: 'Hoist' })).toHaveLength(1);
    expect(cleanAnswers(definition, { aid: false, which: 'Frame', other: 'x' })).toEqual({ aid: false });
  });

  it('reports what stops a form being published', () => {
    expect(definitionProblems({ sections: [] })).toEqual(['Add at least one section.']);
    expect(definitionProblems(definition)).toEqual([]);
  });

  it('ships default forms that can all be published, with unique keys', () => {
    for (const form of DEFAULT_CARE_FORMS) expect(definitionProblems(form.definition)).toEqual([]);
    expect(new Set(DEFAULT_CARE_FORMS.map((form) => form.key)).size).toBe(DEFAULT_CARE_FORMS.length);
  });
});
