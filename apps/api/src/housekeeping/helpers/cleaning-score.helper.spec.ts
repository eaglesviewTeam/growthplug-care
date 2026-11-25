import { BadRequestException } from '@nestjs/common';
import { applyAnswers, blankResults, normaliseChecklist, scoreCheck } from './cleaning-score.helper';

const items = normaliseChecklist([{ label: 'Floors mopped' }, { label: 'Sluice disinfected', critical: true }, { label: 'Bins emptied' }, { label: 'Windows cleaned' }]);

describe('scoreCheck', () => {
  const sheet = (...results: Array<'PASS' | 'FAIL' | 'NA' | null>) => items.map((item, index) => ({ ...item, result: results[index] ?? null }));

  it('scores the share of answered lines that passed', () => {
    expect(scoreCheck(sheet('PASS', 'PASS', 'PASS', 'FAIL'))).toEqual({ score: 75, passed: false, failedCritical: [] });
    expect(scoreCheck(sheet('PASS', 'PASS', 'PASS', 'PASS')).passed).toBe(true);
  });
  it('leaves not-applicable lines out of the score', () => {
    expect(scoreCheck(sheet('PASS', 'PASS', 'NA', 'NA')).score).toBe(100);
  });
  it('passes exactly at the pass mark', () => {
    expect(scoreCheck(sheet('PASS', 'PASS', 'PASS', 'PASS'), 100).passed).toBe(true);
    expect(scoreCheck(sheet('PASS', 'PASS', 'PASS', 'FAIL'), 75).passed).toBe(true);
  });
  it('fails whatever the score when a critical line failed', () => {
    const result = scoreCheck([...sheet('PASS', 'FAIL', 'PASS', 'PASS')]);
    expect(result.score).toBe(75);
    expect(result.failedCritical).toEqual(['Sluice disinfected']);
    expect(result.passed).toBe(false);
    const lines = Array.from({ length: 10 }, (_, index) => ({ id: `line-${index}`, label: index === 9 ? 'Critical' : 'x', critical: index === 9, result: (index === 9 ? 'FAIL' : 'PASS') as 'PASS' | 'FAIL' }));
    const high = scoreCheck(lines);
    expect(high.score).toBe(90);
    expect(high.passed).toBe(false);
  });
  it('has no score when nothing was scored', () => {
    expect(scoreCheck(sheet('NA', 'NA', 'NA', 'NA'))).toEqual({ score: null, passed: false, failedCritical: [] });
  });
});

describe('applyAnswers', () => {
  const stored = blankResults(items);
  const good = items.map((item) => ({ itemId: item.id, result: 'PASS' as const }));

  it('fills every line from the answers', () => {
    const merged = applyAnswers(stored, good);
    expect(merged.every((item) => item.result === 'PASS')).toBe(true);
  });
  it('needs every line answered', () => {
    expect(() => applyAnswers(stored, good.slice(1))).toThrow(BadRequestException);
  });
  it('needs a note for a failed line', () => {
    const answers = [{ itemId: items[0].id, result: 'FAIL' as const }, ...good.slice(1)];
    expect(() => applyAnswers(stored, answers)).toThrow('Say what was wrong');
    expect(applyAnswers(stored, [{ itemId: items[0].id, result: 'FAIL' as const, note: 'Left wet' }, ...good.slice(1)])[0].note).toBe('Left wet');
  });
  it('rejects answers for lines that are not on the check and duplicates', () => {
    expect(() => applyAnswers(stored, [...good, { itemId: 'other', result: 'PASS' as const }])).toThrow(BadRequestException);
    expect(() => applyAnswers(stored, [...good, good[0]])).toThrow(BadRequestException);
  });
});
