import { BadRequestException, ConflictException } from '@nestjs/common';
import { assertCanPublish, assertEditable, assertValidItems, isoDayOfWeek, menuPositionFor, pickMenuFor } from './menu.helper';

const d = (value: string) => new Date(`${value}T00:00:00Z`);
const draft = { status: 'DRAFT', cycleWeeks: 2, startDate: d('2026-11-18'), endDate: null as Date | null };
const dish = { weekNumber: 1, dayOfWeek: 1, name: 'Porridge' };

describe('assertCanPublish', () => {
  it('lets a draft with dishes go live', () => {
    expect(() => assertCanPublish(draft, [dish])).not.toThrow();
  });
  it('only publishes drafts', () => {
    expect(() => assertCanPublish({ ...draft, status: 'PUBLISHED' }, [dish])).toThrow('Only a draft');
    expect(() => assertCanPublish({ ...draft, status: 'ARCHIVED' }, [dish])).toThrow(ConflictException);
  });
  it('needs at least one dish', () => {
    expect(() => assertCanPublish(draft, [])).toThrow('at least one dish');
  });
  it('rejects dishes beyond the cycle and nameless dishes', () => {
    expect(() => assertCanPublish(draft, [{ ...dish, weekNumber: 3 }])).toThrow('beyond the length');
    expect(() => assertCanPublish(draft, [{ ...dish, name: '  ' }])).toThrow('needs a name');
  });
  it('rejects an end date before the start', () => {
    expect(() => assertCanPublish({ ...draft, endDate: d('2026-11-01') }, [dish])).toThrow('ends before');
  });
});

describe('editing', () => {
  it('only lets drafts be edited', () => {
    expect(() => assertEditable('DRAFT')).not.toThrow();
    expect(() => assertEditable('PUBLISHED')).toThrow(ConflictException);
  });
  it('validates the dishes against the cycle', () => {
    expect(() => assertValidItems(2, [{ weekNumber: 2, dayOfWeek: 7 }])).not.toThrow();
    expect(() => assertValidItems(2, [{ weekNumber: 3, dayOfWeek: 1 }])).toThrow(BadRequestException);
    expect(() => assertValidItems(2, [{ weekNumber: 1, dayOfWeek: 8 }])).toThrow(BadRequestException);
    expect(() => assertValidItems(9, [])).toThrow(BadRequestException);
  });
});

describe('menuPositionFor', () => {
  // 2026-11-18 is a Wednesday.
  const menu = { startDate: d('2026-11-18'), cycleWeeks: 2 };
  it('numbers days from Monday', () => {
    expect(isoDayOfWeek(d('2026-11-22'))).toBe(7);
    expect(isoDayOfWeek(d('2026-11-23'))).toBe(1);
  });
  it('is week one from the start until the first Sunday', () => {
    expect(menuPositionFor(d('2026-11-18'), menu)).toEqual({ weekNumber: 1, dayOfWeek: 3 });
    expect(menuPositionFor(d('2026-11-22'), menu)).toEqual({ weekNumber: 1, dayOfWeek: 7 });
  });
  it('moves to week two on the next Monday, then repeats the cycle', () => {
    expect(menuPositionFor(d('2026-11-23'), menu)).toEqual({ weekNumber: 2, dayOfWeek: 1 });
    expect(menuPositionFor(d('2026-11-30'), menu)).toEqual({ weekNumber: 1, dayOfWeek: 1 });
  });
  it('is null before the menu starts', () => {
    expect(menuPositionFor(d('2026-11-17'), menu)).toBeNull();
  });
});

describe('pickMenuFor', () => {
  const orgWide = { id: 'org', careHomeId: null, startDate: d('2026-10-01'), endDate: null as Date | null };
  const homeMenu = { id: 'home', careHomeId: 'h1', startDate: d('2026-09-01'), endDate: null as Date | null };
  it('prefers the home’s own menu', () => {
    expect(pickMenuFor([orgWide, homeMenu], 'h1', d('2026-11-25'))?.id).toBe('home');
  });
  it('falls back to the organisation-wide menu and ignores other homes', () => {
    expect(pickMenuFor([orgWide, { ...homeMenu, careHomeId: 'h2' }], 'h1', d('2026-11-25'))?.id).toBe('org');
  });
  it('respects the dates', () => {
    expect(pickMenuFor([{ ...homeMenu, endDate: d('2026-10-31') }], 'h1', d('2026-11-25'))).toBeNull();
    expect(pickMenuFor([orgWide], 'h1', d('2026-09-30'))).toBeNull();
  });
  it('takes the latest start when two apply', () => {
    expect(pickMenuFor([orgWide, { ...orgWide, id: 'newer', startDate: d('2026-11-01') }], 'h1', d('2026-11-25'))?.id).toBe('newer');
  });
});
