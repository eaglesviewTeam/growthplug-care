import { bucketByMonth, monthsBetween, topCategory } from './incident-trend.helper';

const at = (value: string) => new Date(`${value}T12:00:00Z`);

describe('monthsBetween', () => {
  it('lists every month including quiet ones', () => expect(monthsBetween(at('2025-11-20'), at('2026-02-03'))).toEqual(['2025-11', '2025-12', '2026-01', '2026-02']));
  it('handles a single month', () => expect(monthsBetween(at('2026-05-01'), at('2026-05-31'))).toEqual(['2026-05']));
});

describe('bucketByMonth', () => {
  const months = monthsBetween(at('2026-01-01'), at('2026-03-31'));
  const items = [
    { at: at('2026-01-05'), severity: 'HIGH', category: 'Falls' },
    { at: at('2026-01-20'), severity: 'LOW', category: 'Falls' },
    { at: at('2026-01-21'), severity: 'LOW', category: 'Injuries' },
    { at: at('2026-03-02'), severity: 'CRITICAL', category: 'Fire and safety events' },
    { at: at('2025-12-30'), severity: 'LOW', category: 'Falls' },
  ];
  const buckets = bucketByMonth(items, months, ['LOW', 'MEDIUM', 'HIGH', 'CRITICAL']);
  it('counts per month and ignores items outside the months', () => {
    expect(buckets.map((bucket) => bucket.total)).toEqual([3, 0, 1]);
  });
  it('breaks down by severity with zero for the rest', () => {
    expect(buckets[0].bySeverity).toEqual({ LOW: 2, MEDIUM: 0, HIGH: 1, CRITICAL: 0 });
    expect(buckets[1].bySeverity).toEqual({ LOW: 0, MEDIUM: 0, HIGH: 0, CRITICAL: 0 });
  });
  it('finds the busiest category, or none for an empty month', () => {
    expect(topCategory(buckets[0])).toBe('Falls');
    expect(topCategory(buckets[1])).toBeNull();
  });
});
