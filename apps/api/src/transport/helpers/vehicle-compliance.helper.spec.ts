import { documentStatus, reminderMilestone, roadworthiness, vehicleDocuments } from './vehicle-compliance.helper';

const now = new Date('2026-06-10T09:00:00Z');
const d = (value: string) => new Date(`${value}T00:00:00Z`);

describe('documentStatus', () => {
  it('has no state when no date is recorded', () => expect(documentStatus(null, now).state).toBe('NOT_RECORDED'));
  it('is in date through the due day and expired the day after', () => {
    expect(documentStatus(d('2026-06-10'), now)).toMatchObject({ state: 'DUE_SOON', daysRemaining: 0 });
    expect(documentStatus(d('2026-06-09'), now)).toMatchObject({ state: 'EXPIRED', daysRemaining: -1 });
  });
  it('is due soon within 30 days and compliant beyond', () => {
    expect(documentStatus(d('2026-07-10'), now).state).toBe('DUE_SOON');
    expect(documentStatus(d('2026-07-11'), now).state).toBe('COMPLIANT');
  });
});

describe('roadworthiness', () => {
  const dates = { motDue: d('2027-01-01'), taxDue: d('2027-01-01'), insuranceExpiry: d('2027-01-01'), serviceDue: d('2020-01-01') };
  it('ignores the service date', () => expect(roadworthiness(vehicleDocuments(dates, now))).toBe('COMPLIANT'));
  it('is EXPIRED when any of MOT, tax or insurance has expired', () => expect(roadworthiness(vehicleDocuments({ ...dates, insuranceExpiry: d('2026-01-01') }, now))).toBe('EXPIRED'));
  it('flags a missing date before a due-soon one', () => expect(roadworthiness(vehicleDocuments({ ...dates, motDue: null, taxDue: d('2026-06-20') }, now))).toBe('NOT_RECORDED'));
  it('is DUE_SOON when one is close', () => expect(roadworthiness(vehicleDocuments({ ...dates, taxDue: d('2026-06-20') }, now))).toBe('DUE_SOON'));
});

describe('reminderMilestone', () => {
  it('steps through 60, 30, 7 and 0 days', () => {
    expect(reminderMilestone(90)).toBeNull();
    expect(reminderMilestone(60)).toBe(60);
    expect(reminderMilestone(45)).toBe(60);
    expect(reminderMilestone(30)).toBe(30);
    expect(reminderMilestone(8)).toBe(30);
    expect(reminderMilestone(7)).toBe(7);
    expect(reminderMilestone(1)).toBe(7);
    expect(reminderMilestone(0)).toBe(0);
    expect(reminderMilestone(-20)).toBe(0);
  });
});
