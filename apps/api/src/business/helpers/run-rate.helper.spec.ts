import { financialYearLabel, financialYearOf, financialYearRange, forecastYearEnd, monthRangeInYear } from './run-rate.helper';

describe('financial year', () => {
  it('runs April to March, named for the year it starts in', () => {
    expect(financialYearOf(new Date('2026-04-01T00:00:00Z'))).toBe(2026);
    expect(financialYearOf(new Date('2027-03-31T23:00:00Z'))).toBe(2026);
    expect(financialYearOf(new Date('2026-03-31T12:00:00Z'))).toBe(2025);
  });

  it('gives the range and label', () => {
    const { start, end } = financialYearRange(2026);
    expect(start.toISOString()).toBe('2026-04-01T00:00:00.000Z');
    expect(end.toISOString()).toBe('2027-04-01T00:00:00.000Z');
    expect(financialYearLabel(2026)).toBe('April 2026 to March 2027');
  });

  it('places a calendar month in the right year', () => {
    expect(monthRangeInYear(2026, 4).start.toISOString()).toBe('2026-04-01T00:00:00.000Z');
    expect(monthRangeInYear(2026, 1).start.toISOString()).toBe('2027-01-01T00:00:00.000Z');
    expect(monthRangeInYear(2026, 12).end.toISOString()).toBe('2027-01-01T00:00:00.000Z');
  });
});

describe('forecastYearEnd', () => {
  it('projects the daily run rate over the whole year', () => {
    // 1 April to 10am on 1 July is 91 days and a bit, and a part-day counts as a day: 92 of 365.
    const forecast = forecastYearEnd(100_000, 2026, new Date('2026-07-01T10:00:00Z'));
    expect(forecast).toBe(Math.round((100_000 * 365) / 92));
  });

  it('waits for enough of the year before forecasting', () => {
    expect(forecastYearEnd(10_000, 2026, new Date('2026-04-10T00:00:00Z'))).toBeNull();
  });

  it('is nothing before the year starts and the actual once it has finished', () => {
    expect(forecastYearEnd(5_000, 2027, new Date('2026-06-01T00:00:00Z'))).toBeNull();
    expect(forecastYearEnd(750_000, 2025, new Date('2026-06-01T00:00:00Z'))).toBe(750_000);
  });
});
