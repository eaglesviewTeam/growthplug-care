import { ConflictException } from '@nestjs/common';
import { assertTransition, authorityReportingExpected, nextStatuses } from './outbreak-workflow.helper';

const base = { controlMeasures: null, closureNotes: null, lessonsLearned: null };

describe('assertTransition', () => {
  it('allows the normal path', () => {
    expect(() => assertTransition({ ...base, from: 'SUSPECTED', to: 'CONFIRMED' })).not.toThrow();
    expect(() => assertTransition({ ...base, from: 'CONFIRMED', to: 'CONTAINED', controlMeasures: 'Isolation and deep clean' })).not.toThrow();
    expect(() => assertTransition({ from: 'CONTAINED', to: 'CLOSED', controlMeasures: 'x', closureNotes: 'No new cases for 72 hours', lessonsLearned: 'Earlier isolation' })).not.toThrow();
  });
  it('refuses to skip steps or go backwards', () => {
    expect(() => assertTransition({ ...base, from: 'SUSPECTED', to: 'CONTAINED', controlMeasures: 'x' })).toThrow(ConflictException);
    expect(() => assertTransition({ ...base, from: 'CONFIRMED', to: 'CLOSED', closureNotes: 'x', lessonsLearned: 'y' })).toThrow(ConflictException);
    expect(() => assertTransition({ ...base, from: 'CONFIRMED', to: 'SUSPECTED' })).toThrow(ConflictException);
  });
  it('lets a contained outbreak flare up again', () => {
    expect(() => assertTransition({ ...base, from: 'CONTAINED', to: 'CONFIRMED' })).not.toThrow();
  });
  it('needs control measures to contain', () => {
    expect(() => assertTransition({ ...base, from: 'CONFIRMED', to: 'CONTAINED' })).toThrow('control measures');
    expect(() => assertTransition({ ...base, from: 'CONFIRMED', to: 'CONTAINED', controlMeasures: '   ' })).toThrow('control measures');
  });
  it('needs closure notes and lessons learned to close', () => {
    expect(() => assertTransition({ ...base, from: 'CONTAINED', to: 'CLOSED', lessonsLearned: 'y' })).toThrow('closure notes');
    expect(() => assertTransition({ ...base, from: 'CONTAINED', to: 'CLOSED', closureNotes: 'x' })).toThrow('lessons learned');
  });
  it('does not need lessons learned to rule out a suspected outbreak', () => {
    expect(() => assertTransition({ ...base, from: 'SUSPECTED', to: 'CLOSED', closureNotes: 'Lab result negative' })).not.toThrow();
  });
  it('never reopens a closed outbreak', () => {
    expect(() => assertTransition({ ...base, from: 'CLOSED', to: 'CONFIRMED' })).toThrow('closed');
    expect(nextStatuses('CLOSED')).toEqual([]);
  });
});

describe('authorityReportingExpected', () => {
  it('is expected once confirmed until it is reported', () => {
    expect(authorityReportingExpected('SUSPECTED', null)).toBe(false);
    expect(authorityReportingExpected('CONFIRMED', null)).toBe(true);
    expect(authorityReportingExpected('CONTAINED', null)).toBe(true);
    expect(authorityReportingExpected('CONFIRMED', new Date())).toBe(false);
    expect(authorityReportingExpected('CLOSED', null)).toBe(false);
  });
});
