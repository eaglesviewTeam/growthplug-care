/** Digits only, or null when the text cannot be an NHS number. */
export function normaliseNhsNumber(input: string | null | undefined): string | null {
  const digits = (input ?? '').replace(/[\s-]/g, '');
  return /^\d{10}$/.test(digits) ? digits : null;
}

/** The standard modulus 11 check: nine digits weighted 10 down to 2, check digit last. */
export function isValidNhsNumber(digits: string): boolean {
  if (!/^\d{10}$/.test(digits)) return false;
  const sum = digits
    .slice(0, 9)
    .split('')
    .reduce((total, digit, index) => total + Number(digit) * (10 - index), 0);
  const remainder = sum % 11;
  const check = remainder === 0 ? 0 : 11 - remainder;
  if (check === 10) return false;
  return check === Number(digits[9]);
}

/** Shows only the last four digits, in the usual 3-3-4 grouping. */
export function maskNhsNumber(digits: string | null | undefined): string | null {
  if (!digits) return null;
  const last = digits.slice(-4);
  return `*** *** ${last}`;
}

/** 1234567890 -> 123 456 7890, for people who may see the whole number. */
export function formatNhsNumber(digits: string): string {
  return `${digits.slice(0, 3)} ${digits.slice(3, 6)} ${digits.slice(6)}`;
}
