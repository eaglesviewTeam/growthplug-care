import { cleanFilters, dateRangeOf, enumValue, rangeWhere, selectHomes } from './report-filters.helper';

const homes = [
  { id: 'h1', name: 'Oakfield', regionId: 'r1', regionName: 'South' },
  { id: 'h2', name: 'Willow', regionId: 'r1', regionName: 'South' },
  { id: 'h3', name: 'Elm', regionId: 'r2', regionName: 'North' },
];

describe('selectHomes', () => {
  it('keeps every allowed home without filters', () => expect(selectHomes(homes, {})).toHaveLength(3));
  it('narrows by region and by home', () => {
    expect(selectHomes(homes, { regionId: 'r1' }).map((home) => home.id)).toEqual(['h1', 'h2']);
    expect(selectHomes(homes, { careHomeId: 'h3' }).map((home) => home.id)).toEqual(['h3']);
  });
  it('returns nothing for a home the user cannot see', () => expect(selectHomes(homes, { careHomeId: 'secret' })).toEqual([]));
  it('requires both filters to agree', () => expect(selectHomes(homes, { regionId: 'r2', careHomeId: 'h1' })).toEqual([]));
});

describe('dateRangeOf and rangeWhere', () => {
  it('has no range without dates', () => {
    expect(dateRangeOf({})).toBeNull();
    expect(rangeWhere('createdAt', null)).toEqual({});
  });
  it('covers the whole end day', () => {
    const range = dateRangeOf({ startDate: '2026-01-01', endDate: '2026-01-31' });
    expect(range?.gte?.toISOString()).toBe('2026-01-01T00:00:00.000Z');
    expect(range?.lt?.toISOString()).toBe('2026-02-01T00:00:00.000Z');
    expect(rangeWhere('incidentAt', range)).toEqual({ incidentAt: range });
  });
  it('rejects bad or reversed dates', () => {
    expect(() => dateRangeOf({ startDate: '2026-13-45' })).toThrow();
    expect(() => dateRangeOf({ startDate: '2026-02-01', endDate: '2026-01-01' })).toThrow();
  });
});

describe('cleanFilters and enumValue', () => {
  it('drops unknown keys and blanks', () => expect(cleanFilters({ status: ' OPEN ', category: '', bogus: 'x', regionId: 5 })).toEqual({ status: 'OPEN' }));
  it('accepts allowed values and rejects others', () => {
    expect(enumValue('OPEN', ['OPEN', 'CLOSED'] as const, 'Status')).toBe('OPEN');
    expect(enumValue(undefined, ['OPEN'] as const, 'Status')).toBeUndefined();
    expect(() => enumValue('NOPE', ['OPEN'] as const, 'Status')).toThrow();
  });
});
