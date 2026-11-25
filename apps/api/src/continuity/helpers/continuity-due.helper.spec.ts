import { dueState, testState } from './continuity-due.helper';

const now = new Date('2026-06-10T15:00:00Z');

describe('dueState', () => {
  it('has no state without a date', () => expect(dueState(null, now, 7)).toBe('NOT_SET'));
  it('stays on time until the whole due day has passed', () => {
    expect(dueState(new Date('2026-06-10T00:00:00Z'), now, 7)).toBe('DUE_SOON');
    expect(dueState(new Date('2026-06-09T23:59:00Z'), now, 7)).toBe('OVERDUE');
  });
  it('is due soon inside the window and on track outside it', () => {
    expect(dueState(new Date('2026-06-17T00:00:00Z'), now, 7)).toBe('DUE_SOON');
    expect(dueState(new Date('2026-06-18T00:00:00Z'), now, 7)).toBe('ON_TRACK');
  });
});

describe('testState', () => {
  it('is NEVER for an untested plan even with a date set', () => expect(testState(null, new Date('2027-01-01'), now, 30)).toBe('NEVER'));
  it('follows the next test date once tested', () => expect(testState(new Date('2025-01-01'), new Date('2026-01-01'), now, 30)).toBe('OVERDUE'));
});
