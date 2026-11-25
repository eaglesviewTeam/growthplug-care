import { ageingBucket, bucketOverdue, daysOverdue } from './ageing.helper';

const today = new Date('2026-06-15T10:30:00Z');

describe('daysOverdue', () => {
  it('counts whole days regardless of the time of day', () => {
    expect(daysOverdue(new Date('2026-06-15T23:00:00Z'), today)).toBe(0);
    expect(daysOverdue(new Date('2026-06-14T00:00:00Z'), today)).toBe(1);
    expect(daysOverdue(new Date('2026-06-16T00:00:00Z'), today)).toBe(-1);
  });
});

describe('ageingBucket', () => {
  it('uses the agreed bucket edges', () => {
    expect([0, 1, 7, 8, 14, 15, 30, 31, 400].map(ageingBucket)).toEqual([null, 0, 0, 1, 1, 2, 2, 3, 3]);
  });
});

describe('bucketOverdue', () => {
  it('ignores items that are not overdue and counts per home', () => {
    const { totals, byHome } = bucketOverdue(
      [
        { careHomeId: 'a', dueDate: new Date('2026-06-14') },
        { careHomeId: 'a', dueDate: new Date('2026-05-01') },
        { careHomeId: 'b', dueDate: new Date('2026-06-01') },
        { careHomeId: 'b', dueDate: new Date('2026-06-15') },
        { careHomeId: 'b', dueDate: new Date('2026-07-01') },
      ],
      today,
    );
    expect(totals).toEqual([1, 1, 0, 1]);
    expect(byHome.get('a')).toEqual([1, 0, 0, 1]);
    expect(byHome.get('b')).toEqual([0, 1, 0, 0]);
  });
});
