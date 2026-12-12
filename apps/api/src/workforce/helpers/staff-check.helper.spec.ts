import { checksFor, clearedCount } from './staff-check.helper';

const today = new Date('2026-12-12T09:00:00Z');
const stored = (over: object) => ({ checkType: 'DBS', status: 'CLEARED', completedOn: null, expiresOn: null, reference: null, note: null, ...over });

describe('checksFor', () => {
  it('lists every check, with those not recorded as not started', () => {
    const checks = checksFor([], today);
    expect(checks.length).toBeGreaterThan(5);
    expect(checks.every((check) => check.status === 'NOT_STARTED')).toBe(true);
  });
  it('reads a cleared check past its date as out of date', () => {
    const checks = checksFor([stored({ expiresOn: new Date('2026-12-01') })], today);
    expect(checks.find((check) => check.checkType === 'DBS')?.status).toBe('EXPIRED');
    expect(clearedCount(checks)).toBe(0);
  });
  it('counts a cleared check that is still in date', () => {
    const checks = checksFor([stored({ expiresOn: new Date('2027-12-01') }), stored({ checkType: 'IDENTITY' })], today);
    expect(clearedCount(checks)).toBe(2);
  });
});
