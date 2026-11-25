import { incidentRate, monthWindow, occupiedBedDays, occupiedDays } from './bed-days.helper';

const d = (value: string) => new Date(`${value}T00:00:00Z`);

describe('occupiedDays', () => {
  const start = d('2026-03-01');
  const end = d('2026-03-31');
  it('counts the whole month for a long-stay resident', () => expect(occupiedDays({ admissionDate: d('2025-01-01'), dischargeDate: null }, start, end)).toBe(31));
  it('counts from admission and up to discharge, both days included', () => {
    expect(occupiedDays({ admissionDate: d('2026-03-10'), dischargeDate: null }, start, end)).toBe(22);
    expect(occupiedDays({ admissionDate: d('2026-02-01'), dischargeDate: d('2026-03-05') }, start, end)).toBe(5);
  });
  it('is zero without an admission or outside the month', () => {
    expect(occupiedDays({ admissionDate: null, dischargeDate: null }, start, end)).toBe(0);
    expect(occupiedDays({ admissionDate: d('2026-04-02'), dischargeDate: null }, start, end)).toBe(0);
    expect(occupiedDays({ admissionDate: d('2026-01-01'), dischargeDate: d('2026-02-10') }, start, end)).toBe(0);
  });
  it('adds up across residents', () => expect(occupiedBedDays([{ admissionDate: d('2025-01-01'), dischargeDate: null }, { admissionDate: d('2026-03-30'), dischargeDate: null }], start, end)).toBe(33));
});

describe('incidentRate', () => {
  it('is per 1,000 bed days, to one decimal', () => expect(incidentRate(5, 620)).toBe(8.1));
  it('is the plain count when there is no occupancy', () => expect(incidentRate(4, 0)).toBe(4));
});

describe('monthWindow', () => {
  it('ends at the month end for a past month and at now for the current one', () => {
    const now = new Date('2026-06-15T10:00:00Z');
    expect(monthWindow(new Date('2026-05-20T00:00:00Z'), now).end.toISOString()).toBe('2026-05-31T23:59:59.999Z');
    expect(monthWindow(now, now).end).toEqual(now);
    expect(monthWindow(now, now).start.toISOString()).toBe('2026-06-01T00:00:00.000Z');
  });
});
