import { datesBetween, periodsOverlap, shiftPeriod } from './rota.helpers';

describe('rota times', () => {
  it('reads shift times in UK local time, including summer time', () => {
    expect(shiftPeriod('2026-07-01', '07:00', '15:00').startAt.toISOString()).toBe('2026-07-01T06:00:00.000Z');
    expect(shiftPeriod('2026-12-01', '07:00', '15:00').startAt.toISOString()).toBe('2026-12-01T07:00:00.000Z');
  });

  it('carries a night shift into the next day and spots overlaps', () => {
    const night = shiftPeriod('2026-12-01', '19:00', '07:00');
    expect(night.endAt.toISOString()).toBe('2026-12-02T07:00:00.000Z');
    expect(periodsOverlap(night, shiftPeriod('2026-12-02', '06:00', '14:00'))).toBe(true);
    expect(periodsOverlap(night, shiftPeriod('2026-12-02', '07:00', '14:00'))).toBe(false);
  });

  it('lists chosen weekdays in a range', () => {
    expect(datesBetween('2026-12-07', '2026-12-13', [1, 3])).toEqual(['2026-12-07', '2026-12-09']);
  });
});
