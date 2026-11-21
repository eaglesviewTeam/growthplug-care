import { visibleQuestionIds } from './audit-visibility.helpers';

const questions = [
  { id: 'a', answerType: 'YES_NO', visibleWhen: null },
  { id: 'b', answerType: 'MULTIPLE_CHOICE', visibleWhen: { questionId: 'a', value: 'YES' } },
  { id: 'c', answerType: 'TEXT', visibleWhen: { questionId: 'b', value: 'Other' } },
];

describe('visibleQuestionIds', () => {
  it('shows only the unconditional question until a trigger answer is given', () => {
    expect([...visibleQuestionIds(questions, () => null)]).toEqual(['a']);
  });

  it('shows a dependent question when its trigger matches', () => {
    const values: Record<string, string> = { a: 'YES' };
    expect([...visibleQuestionIds(questions, (id) => values[id])]).toEqual(['a', 'b']);
  });

  it('matches one of several picks, and hides a whole branch when its parent is hidden', () => {
    expect([...visibleQuestionIds(questions, (id) => ({ a: 'YES', b: '["Other","Fire"]' })[id])]).toEqual(['a', 'b', 'c']);
    expect([...visibleQuestionIds(questions, (id) => ({ a: 'NO', b: '["Other"]' })[id])]).toEqual(['a']);
  });
});
