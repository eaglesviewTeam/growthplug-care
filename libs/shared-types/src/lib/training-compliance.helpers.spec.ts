import { expiryFor, trainingCompliancePercent, trainingStatus } from './training-compliance.helpers';

const today = new Date('2026-06-01T00:00:00Z');
const d = (value: string) => new Date(value);

describe('trainingStatus', () => {
  it('is missing with no completions', () => expect(trainingStatus([], today)).toBe('MISSING'));
  it('never lapses without an expiry', () => expect(trainingStatus([{ completedAt: d('2020-01-01'), expiresAt: null }], today)).toBe('COMPLIANT'));
  it('uses the most recent completion', () => {
    expect(trainingStatus([{ completedAt: d('2024-01-01'), expiresAt: d('2025-01-01') }, { completedAt: d('2026-03-01'), expiresAt: d('2027-03-01') }], today)).toBe('COMPLIANT');
  });
  it('flags expiring and expired', () => {
    expect(trainingStatus([{ completedAt: d('2025-06-10'), expiresAt: d('2026-06-20') }], today)).toBe('EXPIRING');
    expect(trainingStatus([{ completedAt: d('2025-01-01'), expiresAt: d('2026-05-01') }], today)).toBe('EXPIRED');
  });
});

describe('trainingCompliancePercent and expiryFor', () => {
  it('counts expiring as in date and is 100 with nothing required', () => {
    expect(trainingCompliancePercent(['COMPLIANT', 'EXPIRING', 'EXPIRED', 'MISSING'])).toBe(50);
    expect(trainingCompliancePercent([])).toBe(100);
  });
  it('adds the validity in months', () => {
    expect(expiryFor(d('2026-01-31'), 12)?.getUTCFullYear()).toBe(2027);
    expect(expiryFor(d('2026-01-31'), null)).toBeNull();
  });
});
