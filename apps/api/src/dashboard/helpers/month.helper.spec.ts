import { countByMonth, monthKey, monthWindows, resolvePeriod } from './month.helper';

describe('resolvePeriod', () => {
  it('defaults to the last six calendar months up to today', () => {
    const { from, to } = resolvePeriod(undefined, undefined, new Date('2026-06-15T10:00:00Z'));
    expect(from.toISOString()).toBe('2026-01-01T00:00:00.000Z');
    expect(to.toISOString()).toBe('2026-06-15T23:59:59.999Z');
  });
  it('swaps dates given the wrong way round', () => {
    const { from, to } = resolvePeriod('2026-05-10', '2026-03-01', new Date());
    expect(from < to).toBe(true);
  });
});

describe('monthWindows', () => {
  it('lists each month and stops the last one at the period end', () => {
    const windows = monthWindows(new Date('2026-04-10T00:00:00Z'), new Date('2026-06-15T23:59:59.999Z'));
    expect(windows.map((window) => window.key)).toEqual(['2026-04', '2026-05', '2026-06']);
    expect(windows[0].label).toBe('Apr 2026');
    expect(windows[0].end.toISOString()).toBe('2026-04-30T23:59:59.999Z');
    expect(windows[2].end.toISOString()).toBe('2026-06-15T23:59:59.999Z');
  });
  it('crosses year ends and keeps only the latest twelve months', () => {
    const windows = monthWindows(new Date('2024-06-01T00:00:00Z'), new Date('2026-02-10T00:00:00Z'));
    expect(windows).toHaveLength(12);
    expect(windows[0].key).toBe('2025-03');
    expect(windows[11].key).toBe('2026-02');
  });
});

describe('countByMonth', () => {
  it('counts dates in their month and ignores others', () => {
    const windows = monthWindows(new Date('2026-04-01T00:00:00Z'), new Date('2026-06-30T00:00:00Z'));
    const counts = countByMonth([new Date('2026-04-02'), new Date('2026-04-30'), new Date('2026-06-01'), new Date('2025-01-01'), null], windows);
    expect(counts).toEqual([2, 0, 1]);
    expect(monthKey(new Date('2026-04-02T00:00:00Z'))).toBe('2026-04');
  });
});
