import { decryptSecret, encryptSecret } from './secret-box.helper';
import { nextReviewDate } from './review-schedule.helper';
import { currentTotp, generateTotpSecret, verifyTotp } from './totp.helper';

describe('totp', () => {
  it('accepts the current code and rejects a wrong or malformed one', () => {
    const secret = generateTotpSecret();
    expect(verifyTotp(secret, currentTotp(secret))).toBe(true);
    expect(verifyTotp(secret, '000000')).toBe(currentTotp(secret) === '000000');
    expect(verifyTotp(secret, 'abc123')).toBe(false);
  });

  it('matches the RFC 6238 reference vector', () => {
    // RFC 6238 SHA-1 secret "12345678901234567890" at T=59s is 94287082; we use 6 digits: 287082.
    const secret = 'GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ';
    expect(currentTotp(secret, 59_000)).toBe('287082');
  });

  it('tolerates one time-step of drift but not two', () => {
    const secret = generateTotpSecret();
    const now = 1_700_000_000_000;
    expect(verifyTotp(secret, currentTotp(secret, now), now + 30_000)).toBe(true);
    expect(verifyTotp(secret, currentTotp(secret, now), now + 90_000)).toBe(false);
  });
});

describe('secret box', () => {
  it('round-trips and rejects a different key', () => {
    const stored = encryptSecret('JBSWY3DPEHPK3PXP', 'key-one');
    expect(decryptSecret(stored, 'key-one')).toBe('JBSWY3DPEHPK3PXP');
    expect(() => decryptSecret(stored, 'key-two')).toThrow();
  });
});

describe('nextReviewDate', () => {
  const from = (iso: string) => new Date(`${iso}T00:00:00.000Z`);

  it('adds calendar periods', () => {
    expect(nextReviewDate(from('2026-01-10'), 'DAILY')?.toISOString().slice(0, 10)).toBe('2026-01-11');
    expect(nextReviewDate(from('2026-01-10'), 'WEEKLY')?.toISOString().slice(0, 10)).toBe('2026-01-17');
    expect(nextReviewDate(from('2026-01-10'), 'QUARTERLY')?.toISOString().slice(0, 10)).toBe('2026-04-10');
    expect(nextReviewDate(from('2026-01-10'), 'ANNUALLY')?.toISOString().slice(0, 10)).toBe('2027-01-10');
  });

  it('keeps month-end dates inside the month', () => {
    expect(nextReviewDate(from('2026-01-31'), 'MONTHLY')?.toISOString().slice(0, 10)).toBe('2026-02-28');
    expect(nextReviewDate(from('2028-01-31'), 'MONTHLY')?.toISOString().slice(0, 10)).toBe('2028-02-29');
  });

  it('has no next date for ad hoc requirements', () => {
    expect(nextReviewDate(from('2026-01-10'), 'AD_HOC')).toBeNull();
  });
});
