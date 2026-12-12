import { formState, nextDueDay } from './form-schedule.helper';

const at = (value: string) => new Date(`${value}T09:00:00Z`);

describe('nextDueDay', () => {
  it('is due today when never done, or on the start date if that is later', () => {
    expect(nextDueDay('WEEKLY', null, null, at('2026-12-12'))).toBe('2026-12-12');
    expect(nextDueDay('WEEKLY', null, at('2027-01-05'), at('2026-12-12'))).toBe('2027-01-05');
  });
  it('adds one interval to the last time it was done', () => {
    expect(nextDueDay('DAILY', at('2026-12-12'), null, at('2026-12-12'))).toBe('2026-12-13');
    expect(nextDueDay('WEEKLY', at('2026-12-01'), null, at('2026-12-12'))).toBe('2026-12-08');
    expect(nextDueDay('QUARTERLY', at('2026-11-30'), null, at('2026-12-12'))).toBe('2027-02-28');
  });
  it('never repeats a form that is once only', () => {
    expect(nextDueDay('ONCE', at('2026-12-01'), null, at('2026-12-12'))).toBeNull();
  });
});

describe('formState', () => {
  it('compares the due day with today', () => {
    const today = at('2026-12-12');
    expect(formState('2026-12-11', today)).toBe('OVERDUE');
    expect(formState('2026-12-12', today)).toBe('DUE');
    expect(formState('2026-12-13', today)).toBe('UPCOMING');
    expect(formState(null, today)).toBe('COMPLETE');
  });
});
