import { activityState, careClock } from './care-daily.helpers';

describe('daily care clock', () => {
  it('reads the date and time in the home, not on the server', () => {
    expect(careClock(new Date('2026-06-30T23:30:00Z'))).toEqual({ date: '2026-07-01', time: '00:30', weekday: 3 });
    expect(careClock(new Date('2026-12-06T09:05:00Z'))).toEqual({ date: '2026-12-06', time: '09:05', weekday: 0 });
  });

  it('marks an activity overdue only once its time has passed', () => {
    const clock = { date: '2026-12-06', time: '10:00', weekday: 0 };
    expect(activityState('09:00', '2026-12-06', undefined, clock)).toBe('OVERDUE');
    expect(activityState('11:00', '2026-12-06', undefined, clock)).toBe('DUE');
    expect(activityState(null, '2026-12-05', undefined, clock)).toBe('OVERDUE');
    expect(activityState('09:00', '2026-12-06', 'REFUSED', clock)).toBe('REFUSED');
  });
});
