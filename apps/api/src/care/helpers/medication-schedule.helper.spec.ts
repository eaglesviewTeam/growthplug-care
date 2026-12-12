import { dueSlots, doseStatus, hasRepeatedRefusals, isOutsideWindow, isTooEarly, localDay, localTimeToUtc, prnWarnings } from './medication-schedule.helper';

const window = { beforeMinutes: 60, afterMinutes: 60, missedAfterMinutes: 240 };
const at = (text: string) => new Date(text);

describe('localTimeToUtc', () => {
  it('matches UTC in winter London time', () => {
    expect(localTimeToUtc('2026-12-13', '08:00', 'Europe/London').toISOString()).toBe('2026-12-13T08:00:00.000Z');
  });
  it('is an hour earlier in UTC during British summer time', () => {
    expect(localTimeToUtc('2026-07-01', '08:00', 'Europe/London').toISOString()).toBe('2026-07-01T07:00:00.000Z');
  });
  it('handles a zone ahead of UTC', () => {
    expect(localTimeToUtc('2026-12-13', '08:00', 'Africa/Lagos').toISOString()).toBe('2026-12-13T07:00:00.000Z');
  });
  it('lands on the right day after the clocks change', () => {
    expect(localTimeToUtc('2026-03-29', '08:00', 'Europe/London').toISOString()).toBe('2026-03-29T07:00:00.000Z');
  });
});

describe('localDay', () => {
  it('uses the home day, not the UTC day', () => {
    expect(localDay(at('2026-07-01T23:30:00Z'), 'Europe/London')).toBe('2026-07-02');
  });
});

describe('dueSlots', () => {
  it('lists the times in order without repeats', () => {
    expect(dueSlots(['20:00', '08:00', '08:00'], '2026-12-13', 'Europe/London', null, null).map((slot) => slot.toISOString())).toEqual(['2026-12-13T08:00:00.000Z', '2026-12-13T20:00:00.000Z']);
  });
  it('gives nothing before the start or after the end', () => {
    expect(dueSlots(['08:00'], '2026-12-13', 'Europe/London', '2026-12-14', null)).toEqual([]);
    expect(dueSlots(['08:00'], '2026-12-13', 'Europe/London', null, '2026-12-12')).toEqual([]);
  });
});

describe('doseStatus', () => {
  const due = at('2026-12-13T08:00:00Z');
  it('is upcoming more than an hour ahead', () => expect(doseStatus(due, at('2026-12-13T06:30:00Z'), window, null)).toBe('UPCOMING'));
  it('is due from an hour before to an hour after', () => {
    expect(doseStatus(due, at('2026-12-13T07:00:00Z'), window, null)).toBe('DUE');
    expect(doseStatus(due, at('2026-12-13T09:00:00Z'), window, null)).toBe('DUE');
  });
  it('is late after the window', () => expect(doseStatus(due, at('2026-12-13T09:01:00Z'), window, null)).toBe('LATE'));
  it('is missed after the cut-off', () => expect(doseStatus(due, at('2026-12-13T12:01:00Z'), window, null)).toBe('MISSED'));
  it('shows what was recorded once there is a record', () => expect(doseStatus(due, at('2026-12-13T20:00:00Z'), window, 'REFUSED')).toBe('REFUSED'));
});

describe('window checks', () => {
  const due = at('2026-12-13T08:00:00Z');
  it('flags a dose recorded outside the window', () => {
    expect(isOutsideWindow(due, at('2026-12-13T08:30:00Z'), window)).toBe(false);
    expect(isOutsideWindow(due, at('2026-12-13T09:30:00Z'), window)).toBe(true);
  });
  it('blocks a dose more than an hour early', () => {
    expect(isTooEarly(due, at('2026-12-13T06:30:00Z'), window)).toBe(true);
    expect(isTooEarly(due, at('2026-12-13T07:30:00Z'), window)).toBe(false);
  });
});

describe('prnWarnings', () => {
  const now = at('2026-12-13T12:00:00Z');
  it('warns when the gap is too short', () => {
    expect(prnWarnings({ now, previousGivenAt: [at('2026-12-13T10:00:00Z')], minGapMinutes: 240, maxPerDay: null })).toHaveLength(1);
  });
  it('warns when the daily maximum is reached', () => {
    const given = [at('2026-12-13T00:00:00Z'), at('2026-12-13T04:00:00Z'), at('2026-12-13T08:00:00Z')];
    expect(prnWarnings({ now, previousGivenAt: given, minGapMinutes: 60, maxPerDay: 3 })).toHaveLength(1);
  });
  it('is quiet when within the limits', () => {
    expect(prnWarnings({ now, previousGivenAt: [at('2026-12-13T06:00:00Z')], minGapMinutes: 240, maxPerDay: 4 })).toEqual([]);
  });
});

describe('hasRepeatedRefusals', () => {
  it('needs three refusals in a row', () => {
    expect(hasRepeatedRefusals(['REFUSED', 'REFUSED', 'REFUSED', 'GIVEN'])).toBe(true);
    expect(hasRepeatedRefusals(['REFUSED', 'GIVEN', 'REFUSED'])).toBe(false);
    expect(hasRepeatedRefusals(['REFUSED', 'REFUSED'])).toBe(false);
  });
});
