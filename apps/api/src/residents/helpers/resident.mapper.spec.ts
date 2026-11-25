import { ageInYears, displayName, isDolsExpiringSoon } from './resident.mapper';

const now = new Date('2026-06-10T12:00:00Z');

describe('resident mapper helpers', () => {
  it('prefers the name a person likes to be called', () => {
    expect(displayName({ firstName: 'Margaret', lastName: 'Ellis', preferredName: 'Peggy' })).toBe('Peggy Ellis');
    expect(displayName({ firstName: 'Margaret', lastName: 'Ellis', preferredName: null })).toBe('Margaret Ellis');
  });

  it('works out age, waiting for the birthday', () => {
    expect(ageInYears(new Date('1940-06-11T00:00:00Z'), now)).toBe(85);
    expect(ageInYears(new Date('1940-06-10T00:00:00Z'), now)).toBe(86);
    expect(ageInYears(null, now)).toBeNull();
  });

  it('flags an authorisation ending within 30 days, or already ended', () => {
    const base = { dolsInPlace: true, status: 'ADMITTED' };
    expect(isDolsExpiringSoon({ ...base, dolsExpiry: new Date('2026-06-30') }, now)).toBe(true);
    expect(isDolsExpiringSoon({ ...base, dolsExpiry: new Date('2026-05-01') }, now)).toBe(true);
    expect(isDolsExpiringSoon({ ...base, dolsExpiry: new Date('2026-09-01') }, now)).toBe(false);
    expect(isDolsExpiringSoon({ ...base, dolsInPlace: false, dolsExpiry: new Date('2026-06-30') }, now)).toBe(false);
    expect(isDolsExpiringSoon({ ...base, status: 'DISCHARGED', dolsExpiry: new Date('2026-06-30') }, now)).toBe(false);
  });
});
