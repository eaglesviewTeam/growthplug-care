import { minimiseResidents } from './booking-residents.helper';

const names = new Map([['r1', 'Ada Lovelace'], ['r2', 'Grace Hopper']]);

describe('minimiseResidents', () => {
  it('gives a count and no names to people who may not see residents', () => {
    const result = minimiseResidents(['r1', 'r2'], false, names);
    expect(result).toEqual({ residentCount: 2, residents: null });
    expect(JSON.stringify(result)).not.toContain('Ada');
  });
  it('names residents for people who may see them', () => expect(minimiseResidents(['r1', 'r2'], true, names).residents).toEqual([{ id: 'r1', name: 'Ada Lovelace' }, { id: 'r2', name: 'Grace Hopper' }]));
  it('still counts a resident whose name could not be found, without inventing one', () => {
    const result = minimiseResidents(['r1', 'gone'], true, names);
    expect(result.residentCount).toBe(2);
    expect(result.residents).toEqual([{ id: 'r1', name: 'Ada Lovelace' }]);
  });
});
