import { assessLicence, seatUtilisation, warrantyState } from './renewal.helper';

const today = new Date('2026-06-01T09:00:00Z');

describe('assessLicence', () => {
  it('is in order well before renewal', () => expect(assessLicence({ status: 'ACTIVE', renewalDate: new Date('2026-12-01T00:00:00Z') }, today)).toEqual({ renewalState: 'OK', daysToRenewal: 183, milestone: null }));

  it('is renewing from 60 days out, with a stronger milestone at 30', () => {
    expect(assessLicence({ status: 'ACTIVE', renewalDate: new Date('2026-07-31T00:00:00Z') }, today)).toMatchObject({ renewalState: 'RENEWING', milestone: 'RENEWAL_60' });
    expect(assessLicence({ status: 'ACTIVE', renewalDate: new Date('2026-07-01T00:00:00Z') }, today)).toMatchObject({ renewalState: 'RENEWING', milestone: 'RENEWAL_30' });
  });

  it('is overdue once the renewal date has passed', () => expect(assessLicence({ status: 'ACTIVE', renewalDate: new Date('2026-05-31T00:00:00Z') }, today)).toMatchObject({ renewalState: 'OVERDUE', milestone: 'RENEWAL_PASSED' }));

  it('never chases a cancelled licence or one with no renewal date', () => {
    expect(assessLicence({ status: 'CANCELLED', renewalDate: new Date('2026-05-01T00:00:00Z') }, today).renewalState).toBe('OK');
    expect(assessLicence({ status: 'ACTIVE', renewalDate: null }, today).renewalState).toBe('OK');
  });
});

describe('seat utilisation and warranty', () => {
  it('works out the share of seats used', () => {
    expect(seatUtilisation(15, 20)).toBe(75);
    expect(seatUtilisation(25, 20)).toBe(125);
    expect(seatUtilisation(0, 0)).toBe(0);
  });

  it('classifies warranty cover', () => {
    expect(warrantyState(null, today)).toBe('UNKNOWN');
    expect(warrantyState(new Date('2026-05-01T00:00:00Z'), today)).toBe('EXPIRED');
    expect(warrantyState(new Date('2026-07-15T00:00:00Z'), today)).toBe('EXPIRING');
    expect(warrantyState(new Date('2027-06-01T00:00:00Z'), today)).toBe('IN_WARRANTY');
  });
});
