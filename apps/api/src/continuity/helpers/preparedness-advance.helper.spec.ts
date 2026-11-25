import { advanceCheck } from './preparedness-advance.helper';

const performedAt = new Date('2026-03-01T10:00:00Z');

describe('advanceCheck', () => {
  it('schedules the next check one frequency after a pass', () => {
    const result = advanceCheck({ frequencyDays: 30 }, performedAt, 'PASS');
    expect(result.lastCompletedAt).toEqual(performedAt);
    expect(result.nextDueAt.toISOString()).toBe('2026-03-31T10:00:00.000Z');
  });
  it('repeats a failed check sooner', () => expect(advanceCheck({ frequencyDays: 180 }, performedAt, 'FAIL').nextDueAt.toISOString()).toBe('2026-03-15T10:00:00.000Z'));
  it('never pushes a failed check later than its frequency', () => expect(advanceCheck({ frequencyDays: 7 }, performedAt, 'FAIL').nextDueAt.toISOString()).toBe('2026-03-08T10:00:00.000Z'));
});
