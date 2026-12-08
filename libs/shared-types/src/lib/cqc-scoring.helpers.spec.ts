import { normaliseQuestions, normaliseResponses, ratingFromPercent, scoreItem } from './cqc-scoring.helpers';
import { DEFAULT_CQC_SCORING_RULES, type QuestionResponse } from './cqc-scoring.types';

const questions = (count: number) => normaliseQuestions(Array.from({ length: count }, (_, index) => `Question ${index + 1}`));
const yes = (withEvidence = true): QuestionResponse => ({ answer: 'YES', comment: null, evidenceIds: withEvidence ? ['e1'] : [] });
const no: QuestionResponse = { answer: 'NO', comment: null, evidenceIds: [] };
const notApplicable: QuestionResponse = { answer: 'NOT_APPLICABLE', comment: null, evidenceIds: [] };

describe('ratingFromPercent', () => {
  it('uses the agreed bands: above 70 Outstanding, 50 to 70 Good, 30 to 50 Requires improvement, below 30 Inadequate', () => {
    expect(ratingFromPercent(71)).toBe('OUTSTANDING');
    expect(ratingFromPercent(70)).toBe('GOOD');
    expect(ratingFromPercent(50)).toBe('GOOD');
    expect(ratingFromPercent(49.9)).toBe('REQUIRES_IMPROVEMENT');
    expect(ratingFromPercent(30)).toBe('REQUIRES_IMPROVEMENT');
    expect(ratingFromPercent(29)).toBe('INADEQUATE');
  });
});

describe('scoreItem', () => {
  it('rates 5 Yes answers out of 10 questions as Good', () => {
    const responses = [...Array(5).fill(yes()), ...Array(5).fill(no)];
    expect(scoreItem(questions(10), responses)).toMatchObject({ score: 50, rating: 'GOOD', questionsAnswered: 10 });
  });

  it('leaves Not applicable out of the points available', () => {
    const responses = [yes(), yes(), notApplicable, notApplicable];
    expect(scoreItem(questions(4), responses)).toMatchObject({ score: 100, available: 4, questionsNotApplicable: 2, rating: 'OUTSTANDING' });
  });

  it('gives the evidence points only when evidence is attached, and counts Yes answers without it', () => {
    const result = scoreItem(questions(2), [yes(true), yes(false)]);
    expect(result).toMatchObject({ earned: 3, available: 4, score: 75, yesWithoutEvidence: 1 });
  });

  it('uses a question’s own points over the defaults', () => {
    const custom = normaliseQuestions([{ text: 'Weighted', yesPoints: 3, evidencePoints: 0 }, 'Plain']);
    expect(scoreItem(custom, [yes(false), no], { ...DEFAULT_CQC_SCORING_RULES, defaultEvidencePoints: 0 })).toMatchObject({ earned: 3, available: 4, score: 75 });
  });

  it('has no score or rating until something that applies is answered', () => {
    expect(scoreItem(questions(3), normaliseResponses([], 3))).toMatchObject({ score: null, rating: null, questionsAnswered: 0 });
    expect(scoreItem(questions(1), [notApplicable])).toMatchObject({ score: null, rating: null });
  });
});

describe('normaliseQuestions', () => {
  it('reads questions saved as plain text and drops blank ones', () => {
    expect(normaliseQuestions(['Is it safe?', '  ', { text: 'Has points', yesPoints: 2 }])).toEqual([
      { text: 'Is it safe?', yesPoints: null, noPoints: null, evidencePoints: null, evidenceRequirement: null },
      { text: 'Has points', yesPoints: 2, noPoints: null, evidencePoints: null, evidenceRequirement: null },
    ]);
  });
});
