import { DUE_DAYS_BY_PRIORITY } from '../constants/maintenance.constants';
import { isWorkOrderOverdue, preventiveDueDate, reactiveDueDate } from './work-order-due.helper';
import { advanceSchedule, earliestNextDue, isScheduleDue, shouldGenerateWorkOrder } from './schedule.helper';

const d = (value: string) => new Date(`${value}T00:00:00Z`);
const day = (date: Date) => date.toISOString().slice(0, 10);

describe('priority due days', () => {
  it('gives urgent faults the shortest time', () => {
    expect(DUE_DAYS_BY_PRIORITY.CRITICAL).toBeLessThan(DUE_DAYS_BY_PRIORITY.HIGH);
    expect(DUE_DAYS_BY_PRIORITY.HIGH).toBeLessThan(DUE_DAYS_BY_PRIORITY.MEDIUM);
    expect(DUE_DAYS_BY_PRIORITY.MEDIUM).toBeLessThan(DUE_DAYS_BY_PRIORITY.LOW);
  });
  it('counts reactive due dates from the day reported, ignoring the time', () => {
    expect(day(reactiveDueDate('CRITICAL', new Date('2026-05-04T18:30:00Z')))).toBe('2026-05-05');
    expect(day(reactiveDueDate('HIGH', d('2026-05-04')))).toBe('2026-05-07');
    expect(day(reactiveDueDate('LOW', d('2026-05-04')))).toBe('2026-06-03');
  });
  it('counts planned work from the date it was scheduled for', () => expect(day(preventiveDueDate('MEDIUM', d('2026-05-04')))).toBe('2026-05-18'));
});

describe('isWorkOrderOverdue', () => {
  const today = d('2026-05-10');
  it('is overdue only when open and past due', () => {
    expect(isWorkOrderOverdue('IN_PROGRESS', d('2026-05-09'), today)).toBe(true);
    expect(isWorkOrderOverdue('IN_PROGRESS', d('2026-05-10'), today)).toBe(false);
    expect(isWorkOrderOverdue('COMPLETED', d('2026-05-01'), today)).toBe(false);
    expect(isWorkOrderOverdue('CANCELLED', d('2026-05-01'), today)).toBe(false);
    expect(isWorkOrderOverdue('REPORTED', null, today)).toBe(false);
  });
});

describe('schedules', () => {
  const today = d('2026-05-10');
  it('is due on and after its date', () => {
    expect(isScheduleDue(d('2026-05-10'), today)).toBe(true);
    expect(isScheduleDue(d('2026-05-01'), today)).toBe(true);
    expect(isScheduleDue(d('2026-05-11'), today)).toBe(false);
  });
  it('generates a job only when on, due and nothing is already open', () => {
    expect(shouldGenerateWorkOrder({ isActive: true, nextDueAt: d('2026-05-10') }, today, false)).toBe(true);
    expect(shouldGenerateWorkOrder({ isActive: true, nextDueAt: d('2026-05-10') }, today, true)).toBe(false);
    expect(shouldGenerateWorkOrder({ isActive: false, nextDueAt: d('2026-05-10') }, today, false)).toBe(false);
    expect(shouldGenerateWorkOrder({ isActive: true, nextDueAt: d('2026-06-01') }, today, false)).toBe(false);
  });
  it('moves the next date on from the day the job was completed', () => {
    expect(day(advanceSchedule(new Date('2026-05-12T15:00:00Z'), 30))).toBe('2026-06-11');
    expect(day(advanceSchedule(d('2026-12-20'), 14))).toBe('2027-01-03');
  });
  it('finds the earliest next date across active schedules', () => {
    const found = earliestNextDue([{ isActive: true, nextDueAt: d('2026-08-01') }, { isActive: true, nextDueAt: d('2026-07-01') }, { isActive: false, nextDueAt: d('2026-06-01') }]);
    expect(day(found as Date)).toBe('2026-07-01');
    expect(earliestNextDue([{ isActive: false, nextDueAt: d('2026-06-01') }])).toBeNull();
    expect(earliestNextDue([])).toBeNull();
  });
});
