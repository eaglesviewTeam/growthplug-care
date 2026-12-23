import type { StoredQuizQuestion } from '../interfaces/policy-quiz.interface';
import { describeAnswer, missedQuestions, reportFromAnswers, reportFromModel, secondsBetween } from './policy-quiz-report.helper';

const single: StoredQuizQuestion = { question: 'How often is hand hygiene recorded?', type: 'SINGLE', options: ['Daily', 'Weekly', 'Monthly'], correctIndexes: [0], acceptedAnswers: [], explanation: 'It is recorded every day.' };
const multiple: StoredQuizQuestion = { question: 'Which need gloves?', type: 'MULTIPLE', options: ['A', 'B', 'C', 'D'], correctIndexes: [0, 2], acceptedAnswers: [], explanation: 'Gloves for A and C.' };
const text: StoredQuizQuestion = { question: 'How many hours?', type: 'TEXT', options: [], correctIndexes: [], acceptedAnswers: ['four'], explanation: 'Four hours.' };

describe('secondsBetween', () => {
  it('counts whole seconds and is never negative', () => {
    expect(secondsBetween(new Date('2026-12-23T10:00:00Z'), new Date('2026-12-23T10:02:30.400Z'))).toBe(150);
    expect(secondsBetween(new Date('2026-12-23T10:00:10Z'), new Date('2026-12-23T10:00:00Z'))).toBe(0);
  });
  it('is 0 when timing never started and capped at a day', () => {
    expect(secondsBetween(null, new Date())).toBe(0);
    expect(secondsBetween(new Date('2026-12-01T00:00:00Z'), new Date('2026-12-23T00:00:00Z'))).toBe(86_400);
  });
});

describe('describeAnswer', () => {
  it('names chosen options with their letters', () => {
    expect(describeAnswer(single, 1)).toBe('B. Weekly');
    expect(describeAnswer(multiple, [0, 3])).toBe('A. A; D. D');
  });
  it('shows typed words, and No answer when empty', () => {
    expect(describeAnswer(text, '  five ')).toBe('five');
    expect(describeAnswer(text, '  ')).toBe('No answer');
    expect(describeAnswer(single, null)).toBe('No answer');
  });
  it('ignores an option number that does not exist', () => {
    expect(describeAnswer(single, 9)).toBe('No answer');
  });
});

describe('missedQuestions and reportFromAnswers', () => {
  const grade = { feedback: [{ correct: false, explanation: 'It is recorded every day.' }, { correct: true, explanation: null }], percent: 50, passed: false, correctCount: 1, totalQuestions: 2 };
  it('lists only the wrong ones, with what was answered', () => {
    const misses = missedQuestions([single, text], [1, 'four'], grade);
    expect(misses).toEqual([{ question: single.question, yourAnswer: 'B. Weekly', explanation: 'It is recorded every day.' }]);
  });
  it('builds a report from the wrong answers when AI is off', () => {
    const report = reportFromAnswers(grade, missedQuestions([single, text], [1, 'four'], grade));
    expect(report.source).toBe('answers');
    expect(report.sections).toHaveLength(1);
    expect(report.summary).toContain('1 of 2');
  });
  it('congratulates a perfect score and lists nothing to revisit', () => {
    const report = reportFromAnswers({ percent: 100, passed: true, correctCount: 2, totalQuestions: 2 }, []);
    expect(report.sections).toEqual([]);
    expect(report.summary).toContain('every question right');
  });
});

describe('reportFromModel', () => {
  it('drops empty parts and rejects an empty summary', () => {
    expect(reportFromModel({ summary: ' ', sections: [] })).toBeNull();
    const report = reportFromModel({ summary: 'Good effort.', sections: [{ topic: 'Hand hygiene', reason: 'Missed how often.' }, { topic: '', reason: 'x' }] });
    expect(report).toEqual({ summary: 'Good effort.', sections: [{ topic: 'Hand hygiene', reason: 'Missed how often.' }], source: 'ai' });
  });
});
