import { daysOverdue, escalationDedupeKey, escalationRecipients, isEscalatable } from './escalation-selection.helper';

const today = new Date('2026-06-10T09:30:00Z');

describe('daysOverdue / isEscalatable', () => {
  it('counts whole days ignoring the time of day', () => {
    expect(daysOverdue(new Date('2026-06-03T23:00:00Z'), today)).toBe(7);
    expect(daysOverdue(new Date('2026-06-10T00:00:00Z'), today)).toBe(0);
    expect(daysOverdue(new Date('2026-06-12T00:00:00Z'), today)).toBe(-2);
  });
  it('waits for the number of days in the rule', () => {
    expect(isEscalatable(new Date('2026-06-03'), 7, today)).toBe(true);
    expect(isEscalatable(new Date('2026-06-04'), 7, today)).toBe(false);
  });
  it('treats something due today or later as not overdue, even for a zero-day rule', () => {
    expect(isEscalatable(new Date('2026-06-10'), 0, today)).toBe(false);
    expect(isEscalatable(new Date('2026-06-09'), 0, today)).toBe(true);
  });
});

describe('escalationDedupeKey', () => {
  it('is stable per rule, trigger and item and differs between rules', () => {
    expect(escalationDedupeKey('r1', 'OVERDUE_ACTION', 'a1')).toBe('r1:OVERDUE_ACTION:a1');
    expect(escalationDedupeKey('r2', 'OVERDUE_ACTION', 'a1')).not.toBe(escalationDedupeKey('r1', 'OVERDUE_ACTION', 'a1'));
  });
});

describe('escalationRecipients', () => {
  const sources = { homeManagerId: 'home', regionalManagerId: 'region' };
  it('includes only who the rule names, once each', () => {
    expect(escalationRecipients({ notifyHomeManager: true, notifyRegionalManager: false, notifyUserIds: ['x', 'home'] }, sources)).toEqual(['home', 'x']);
    expect(escalationRecipients({ notifyHomeManager: false, notifyRegionalManager: true, notifyUserIds: [] }, sources)).toEqual(['region']);
  });
  it('skips a manager that does not exist', () => {
    expect(escalationRecipients({ notifyHomeManager: true, notifyRegionalManager: true, notifyUserIds: [] }, { homeManagerId: null, regionalManagerId: null })).toEqual([]);
  });
});
