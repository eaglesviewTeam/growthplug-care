import { closingIsDue, evaluateKitchenCheck, missingDailyChecks } from './kitchen-check.helper';

describe('evaluateKitchenCheck', () => {
  it('passes a fridge from 0 to 5 degrees and fails outside it', () => {
    expect(evaluateKitchenCheck('FRIDGE_TEMPERATURE', 0).passed).toBe(true);
    expect(evaluateKitchenCheck('FRIDGE_TEMPERATURE', 5).passed).toBe(true);
    const warm = evaluateKitchenCheck('FRIDGE_TEMPERATURE', 5.1);
    expect(warm.passed).toBe(false);
    expect(warm.reason).toBe('Fridge temperature of 5.1°C is above the 5°C limit');
    expect(evaluateKitchenCheck('FRIDGE_TEMPERATURE', -1).reason).toContain('below the 0°C limit');
  });
  it('passes a freezer at minus 18 or colder', () => {
    expect(evaluateKitchenCheck('FREEZER_TEMPERATURE', -18).passed).toBe(true);
    expect(evaluateKitchenCheck('FREEZER_TEMPERATURE', -22).passed).toBe(true);
    expect(evaluateKitchenCheck('FREEZER_TEMPERATURE', -17.9).passed).toBe(false);
  });
  it('passes hot holding at 63 or hotter', () => {
    expect(evaluateKitchenCheck('HOT_HOLDING', 63).passed).toBe(true);
    expect(evaluateKitchenCheck('HOT_HOLDING', 62.9).passed).toBe(false);
    expect(evaluateKitchenCheck('HOT_HOLDING', 80).passed).toBe(true);
  });
  it('needs a reading for the thermometer checks', () => {
    expect(evaluateKitchenCheck('FRIDGE_TEMPERATURE', null)).toEqual({ passed: false, valueRequired: true, reason: null });
    expect(evaluateKitchenCheck('HOT_HOLDING', undefined).valueRequired).toBe(true);
  });
  it('ignores the reading for the other checks and uses the person’s answer, passing by default', () => {
    expect(evaluateKitchenCheck('OPENING', null)).toEqual({ passed: true, valueRequired: false, reason: null });
    expect(evaluateKitchenCheck('CLEANING', null, false).passed).toBe(false);
    expect(evaluateKitchenCheck('DELIVERY', 99, true).passed).toBe(true);
  });
});

describe('daily checks', () => {
  it('lists the missing opening and closing checks', () => {
    expect(missingDailyChecks([], true)).toEqual(['OPENING', 'CLOSING']);
    expect(missingDailyChecks(['OPENING'], true)).toEqual(['CLOSING']);
    expect(missingDailyChecks(['OPENING', 'CLOSING', 'DELIVERY'], true)).toEqual([]);
  });
  it('only asks for closing once it is due', () => {
    expect(missingDailyChecks(['OPENING'], false)).toEqual([]);
    expect(closingIsDue(new Date('2026-11-25T16:59:00Z'))).toBe(false);
    expect(closingIsDue(new Date('2026-11-25T17:00:00Z'))).toBe(true);
  });
});
