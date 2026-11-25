import { formatNhsNumber, isValidNhsNumber, maskNhsNumber, normaliseNhsNumber } from './nhs-number.helper';

describe('NHS number helpers', () => {
  it('strips spaces and dashes and rejects anything that is not ten digits', () => {
    expect(normaliseNhsNumber('943 476 5919')).toBe('9434765919');
    expect(normaliseNhsNumber('943-476-5919')).toBe('9434765919');
    expect(normaliseNhsNumber('12345')).toBeNull();
    expect(normaliseNhsNumber('abcdefghij')).toBeNull();
    expect(normaliseNhsNumber(null)).toBeNull();
  });

  it('checks the modulus 11 digit', () => {
    expect(isValidNhsNumber('9434765919')).toBe(true);
    expect(isValidNhsNumber('9434765918')).toBe(false);
    expect(isValidNhsNumber('123')).toBe(false);
  });

  it('shows only the last four digits when masked', () => {
    expect(maskNhsNumber('9434765919')).toBe('*** *** 5919');
    expect(maskNhsNumber(null)).toBeNull();
    expect(maskNhsNumber('9434765919')).not.toContain('943');
  });

  it('groups digits for people who may see the whole number', () => {
    expect(formatNhsNumber('9434765919')).toBe('943 476 5919');
  });
});
