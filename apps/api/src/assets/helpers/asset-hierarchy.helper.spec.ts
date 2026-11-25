import { createsCycle } from './asset-hierarchy.helper';

const tree = new Map<string, string | null>([
  ['building', null],
  ['wing', 'building'],
  ['boiler', 'wing'],
  ['standalone', null],
]);

describe('createsCycle', () => {
  it('allows a top-level asset to have no parent', () => expect(createsCycle('building', null, tree)).toBe(false));
  it('allows moving an asset under an unrelated asset', () => expect(createsCycle('boiler', 'standalone', tree)).toBe(false));
  it('rejects an asset being its own parent', () => expect(createsCycle('wing', 'wing', tree)).toBe(true));
  it('rejects a parent made a child of its own descendant', () => {
    expect(createsCycle('building', 'wing', tree)).toBe(true);
    expect(createsCycle('building', 'boiler', tree)).toBe(true);
  });
  it('allows a child to move up to its grandparent', () => expect(createsCycle('boiler', 'building', tree)).toBe(false));
  it('treats an endless chain in bad data as a loop', () => {
    const loop = new Map<string, string | null>([['a', 'b'], ['b', 'a']]);
    expect(createsCycle('new', 'a', loop)).toBe(true);
  });
});
