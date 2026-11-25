import { flagObservation, isLowFluid, recordedAtProblem, repositioningGap, unitFor, validateObservationEntry, weightLossPercent, weightLossReason } from './observation.helper';

const at = (value: string) => new Date(value);

describe('validateObservationEntry', () => {
  it('needs a unit for vitals and the top blood pressure number above the bottom', () => {
    expect(validateObservationEntry({ type: 'VITALS' })).toMatch(/Choose which vital/);
    expect(validateObservationEntry({ type: 'VITALS', unit: 'mmHg', valueNumber: 120, valueSecondary: 80 })).toBeNull();
    expect(validateObservationEntry({ type: 'VITALS', unit: 'mmHg', valueNumber: 80, valueSecondary: 120 })).toMatch(/higher/);
    expect(validateObservationEntry({ type: 'VITALS', unit: 'bpm', valueNumber: 400 })).toMatch(/Pulse/);
  });
  it('refuses typing mistakes', () => {
    expect(validateObservationEntry({ type: 'WEIGHT', valueNumber: 7 })).toMatch(/Weight/);
    expect(validateObservationEntry({ type: 'WEIGHT', valueNumber: 64.5 })).toBeNull();
    expect(validateObservationEntry({ type: 'MOOD', valueNumber: 2.5 })).toMatch(/whole number/);
    expect(validateObservationEntry({ type: 'FLUID_INTAKE', valueNumber: 250 })).toBeNull();
  });
  it('needs a position for repositioning and words for other', () => {
    expect(validateObservationEntry({ type: 'REPOSITIONING' })).toMatch(/position/);
    expect(validateObservationEntry({ type: 'REPOSITIONING', valueText: 'Left side' })).toBeNull();
    expect(validateObservationEntry({ type: 'OTHER', valueText: ' ' })).toMatch(/Write/);
  });
  it('stores vitals under the unit chosen and other types under their own', () => {
    expect(unitFor({ type: 'VITALS', unit: 'bpm' })).toBe('bpm');
    expect(unitFor({ type: 'WEIGHT' })).toBe('kg');
    expect(unitFor({ type: 'OTHER' })).toBeNull();
  });
});

describe('recordedAtProblem', () => {
  const now = at('2026-05-10T12:00:00Z');
  it('refuses the future and entries more than 72 hours old', () => {
    expect(recordedAtProblem(at('2026-05-10T11:00:00Z'), now)).toBeNull();
    expect(recordedAtProblem(at('2026-05-10T13:00:00Z'), now)).toMatch(/future/);
    expect(recordedAtProblem(at('2026-05-06T12:00:00Z'), now)).toMatch(/72 hours/);
  });
});

describe('weight loss', () => {
  const current = { value: 57, at: at('2026-05-10T08:00:00Z') };
  it('compares with the earliest weight inside each window', () => {
    const history = [{ value: 60, at: at('2026-04-20T08:00:00Z') }, { value: 59, at: at('2026-05-01T08:00:00Z') }, { value: 70, at: at('2025-12-20T08:00:00Z') }];
    expect(weightLossPercent(current, history)).toEqual({ percent30: 5, percent6m: 18.6 });
  });
  it('has nothing to compare with when there are no earlier weights in the window', () => {
    expect(weightLossPercent(current, [{ value: 60, at: at('2025-09-01T08:00:00Z') }])).toEqual({ percent30: null, percent6m: null });
  });
  it('flags 5% in 30 days or 10% in 6 months', () => {
    expect(weightLossReason({ percent30: 5, percent6m: null })).toMatch(/30 days/);
    expect(weightLossReason({ percent30: 4.9, percent6m: 10 })).toMatch(/6 months/);
    expect(weightLossReason({ percent30: 4.9, percent6m: 9.9 })).toBeNull();
  });
});

describe('flagObservation', () => {
  const recordedAt = at('2026-05-10T19:00:00Z');
  it('flags vitals outside the limits only', () => {
    expect(flagObservation({ type: 'VITALS', unit: 'mmHg', valueNumber: 85, valueSecondary: 55 }, { recordedAt }).isFlagged).toBe(true);
    expect(flagObservation({ type: 'VITALS', unit: 'mmHg', valueNumber: 120, valueSecondary: 80 }, { recordedAt }).isFlagged).toBe(false);
    expect(flagObservation({ type: 'VITALS', unit: '°C', valueNumber: 38.4 }, { recordedAt }).flagReason).toMatch(/Temperature/);
    expect(flagObservation({ type: 'VITALS', unit: '%', valueNumber: 90 }, { recordedAt }).isFlagged).toBe(true);
    expect(flagObservation({ type: 'BLOOD_GLUCOSE', valueNumber: 3.2 }, { recordedAt }).isFlagged).toBe(true);
  });
  it('flags a weight that has dropped', () => {
    const result = flagObservation({ type: 'WEIGHT', valueNumber: 57 }, { recordedAt, weightHistory: [{ value: 61, at: at('2026-05-01T08:00:00Z') }] });
    expect(result.isFlagged).toBe(true);
  });
  it('judges fluid for the day only from the evening', () => {
    expect(flagObservation({ type: 'FLUID_INTAKE', valueNumber: 200 }, { recordedAt, fluidTotalToday: 700 }).isFlagged).toBe(true);
    expect(flagObservation({ type: 'FLUID_INTAKE', valueNumber: 200 }, { recordedAt: at('2026-05-10T10:00:00Z'), fluidTotalToday: 200 }).isFlagged).toBe(false);
    expect(isLowFluid(1200, recordedAt)).toBe(false);
  });
});

describe('repositioningGap', () => {
  const now = at('2026-05-10T12:00:00Z');
  it('is overdue past the interval, and when never done', () => {
    expect(repositioningGap(at('2026-05-10T09:00:00Z'), now)).toEqual({ overdue: false, hours: 3 });
    expect(repositioningGap(at('2026-05-10T07:00:00Z'), now)).toEqual({ overdue: true, hours: 5 });
    expect(repositioningGap(null, now)).toEqual({ overdue: true, hours: null });
  });
});
