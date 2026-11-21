import { computeAuditScore, scoreAnswer, type ScorableQuestion } from './audit-scoring.helper';

const yesNo = (id: string, weight = 1, isCritical = false): ScorableQuestion => ({ id, answerType: 'YES_NO', weight, isCritical, options: null });
const answer = (questionId: string, value: string, type: ScorableQuestion['answerType'] = 'YES_NO') => ({ questionId, score: scoreAnswer({ answerType: type, options: null }, value) });

describe('scoreAnswer', () => {
  it('scores the fixed answer types', () => {
    expect(scoreAnswer({ answerType: 'YES_NO', options: null }, 'YES')).toBe(1);
    expect(scoreAnswer({ answerType: 'PASS_FAIL', options: null }, 'FAIL')).toBe(0);
    expect(scoreAnswer({ answerType: 'COMPLIANT_NON_COMPLIANT', options: null }, 'COMPLIANT')).toBe(1);
  });

  it('treats not-applicable and empty answers as unscored', () => {
    expect(scoreAnswer({ answerType: 'YES_NO_NA', options: null }, 'NA')).toBeNull();
    expect(scoreAnswer({ answerType: 'YES_NO', options: null }, '')).toBeNull();
    expect(scoreAnswer({ answerType: 'TEXT', options: null }, 'anything')).toBeNull();
  });

  it('scores single and multiple choice from option scores', () => {
    const options = [{ label: 'Daily', score: 100 }, { label: 'Weekly', score: 50 }, { label: 'Never', score: 0 }];
    expect(scoreAnswer({ answerType: 'SINGLE_CHOICE', options }, 'Weekly')).toBe(0.5);
    expect(scoreAnswer({ answerType: 'MULTIPLE_CHOICE', options }, JSON.stringify(['Weekly', 'Daily']))).toBe(1);
    expect(scoreAnswer({ answerType: 'SINGLE_CHOICE', options }, 'Unknown')).toBeNull();
  });
});

describe('computeAuditScore', () => {
  it('weights questions and rounds to a whole percentage', () => {
    const questions = [yesNo('a', 3), yesNo('b', 1)];
    const result = computeAuditScore(questions, [answer('a', 'YES'), answer('b', 'NO')], 70);
    expect(result.score).toBe(75);
    expect(result.result).toBe('PASS');
  });

  it('excludes not-applicable answers from both sides', () => {
    const questions = [yesNo('a'), { ...yesNo('b'), answerType: 'YES_NO_NA' as const }];
    const result = computeAuditScore(questions, [answer('a', 'YES'), answer('b', 'NA', 'YES_NO_NA')], 100);
    expect(result.possible).toBe(1);
    expect(result.score).toBe(100);
  });

  it('fails on a critical miss even with a high score', () => {
    const questions = [yesNo('a', 1, true), yesNo('b'), yesNo('c'), yesNo('d')];
    const result = computeAuditScore(questions, [answer('a', 'NO'), answer('b', 'YES'), answer('c', 'YES'), answer('d', 'YES')], 50);
    expect(result.score).toBe(75);
    expect(result.criticalFailures).toBe(1);
    expect(result.result).toBe('FAIL');
  });

  it('fails below the pass mark and ignores zero-weight questions', () => {
    const result = computeAuditScore([yesNo('a'), yesNo('b', 0)], [answer('a', 'NO'), answer('b', 'YES')], 80);
    expect(result.score).toBe(0);
    expect(result.result).toBe('FAIL');
  });

  it('scores a rating from none (1) to full marks (5)', () => {
    const question = { answerType: 'RATING_SCALE' as const, options: null };
    expect(scoreAnswer(question, '1')).toBe(0);
    expect(scoreAnswer(question, '3')).toBe(0.5);
    expect(scoreAnswer(question, '5')).toBe(1);
    expect(scoreAnswer(question, '6')).toBeNull();
    expect(scoreAnswer({ answerType: 'SIGNATURE', options: null }, 'data:image/png;base64,AAAA')).toBeNull();
  });
});
