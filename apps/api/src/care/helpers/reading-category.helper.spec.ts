import { flagCustomReading, validateCustomReading } from './reading-category.helper';

const sugar = { name: 'Ketones', unit: 'mmol/L', isNumeric: true, normalMin: 0, normalMax: 0.6 };
const words = { name: 'Skin check', unit: null, isNumeric: false, normalMin: null, normalMax: null };

describe('validateCustomReading', () => {
  it('needs a number for a numeric kind and words for a written one', () => {
    expect(validateCustomReading(sugar, {})).toMatch(/number/);
    expect(validateCustomReading(sugar, { valueNumber: 0.3 })).toBeNull();
    expect(validateCustomReading(words, { valueText: ' ' })).toMatch(/Write/);
    expect(validateCustomReading(words, { valueText: 'Red heel' })).toBeNull();
  });
});

describe('flagCustomReading', () => {
  it('flags a number outside the range the home set', () => {
    expect(flagCustomReading(sugar, 0.3).isFlagged).toBe(false);
    expect(flagCustomReading(sugar, 1.2).flagReason).toMatch(/above the usual 0.6/);
    expect(flagCustomReading({ ...sugar, normalMin: 0.1 }, 0.05).flagReason).toMatch(/below/);
  });
  it('never flags a written reading or a kind with no range', () => {
    expect(flagCustomReading(words, null).isFlagged).toBe(false);
    expect(flagCustomReading({ ...sugar, normalMin: null, normalMax: null }, 99).isFlagged).toBe(false);
  });
});
