import { addDays, computeDeadline, deadlineWhere, deadlinesFor } from './complaint-deadline.helper';

const now = new Date('2026-06-10T15:30:00Z');
const base = { status: 'RECEIVED', acknowledgementDue: new Date('2026-06-13T00:00:00Z'), acknowledgedAt: null, responseDeadline: new Date('2026-07-08T00:00:00Z'), responseSentAt: null };

describe('complaint deadlines', () => {
  it('fixes the deadlines from the day the complaint arrived', () => {
    const { acknowledgementDue, responseDeadline } = deadlinesFor(new Date('2026-06-01T17:45:00Z'));
    expect(acknowledgementDue.toISOString()).toBe('2026-06-04T00:00:00.000Z');
    expect(responseDeadline.toISOString()).toBe('2026-06-29T00:00:00.000Z');
    expect(addDays(new Date('2026-12-30T10:00:00Z'), 3).toISOString()).toBe('2027-01-02T00:00:00.000Z');
  });

  it('counts the acknowledgement first and calls three days out due soon', () => {
    const result = computeDeadline(base, now);
    expect(result).toMatchObject({ state: 'DUE_SOON', next: 'ACKNOWLEDGEMENT', daysRemaining: 3 });
  });

  it('is on track when the deadline is more than three days away', () => {
    expect(computeDeadline({ ...base, acknowledgementDue: new Date('2026-06-14T00:00:00Z') }, now).state).toBe('ON_TRACK');
  });

  it('treats the due day itself as due soon and the day after as overdue', () => {
    expect(computeDeadline({ ...base, acknowledgementDue: new Date('2026-06-10T00:00:00Z') }, now)).toMatchObject({ state: 'DUE_SOON', daysRemaining: 0 });
    expect(computeDeadline({ ...base, acknowledgementDue: new Date('2026-06-09T00:00:00Z') }, now)).toMatchObject({ state: 'OVERDUE', daysRemaining: -1 });
  });

  it('moves on to the response deadline once acknowledged', () => {
    const result = computeDeadline({ ...base, status: 'ASSIGNED', acknowledgedAt: new Date('2026-06-02T00:00:00Z') }, now);
    expect(result).toMatchObject({ state: 'ON_TRACK', next: 'RESPONSE', daysRemaining: 28 });
  });

  it('stops counting once answered or finished', () => {
    const answered = { ...base, acknowledgedAt: new Date('2026-06-02T00:00:00Z'), responseSentAt: new Date('2026-06-09T00:00:00Z') };
    expect(computeDeadline(answered, now)).toMatchObject({ state: 'MET', next: null, daysRemaining: null });
    expect(computeDeadline({ ...base, status: 'CLOSED', acknowledgementDue: new Date('2020-01-01T00:00:00Z') }, now).state).toBe('MET');
  });

  it('builds database filters for the open statuses only', () => {
    const overdue = deadlineWhere('OVERDUE', now);
    expect(overdue.status.in).not.toContain('CLOSED');
    expect(overdue.OR).toHaveLength(2);
    expect(overdue.OR[0]).toEqual({ acknowledgedAt: null, acknowledgementDue: { lt: new Date('2026-06-10T00:00:00Z') } });
    expect(deadlineWhere('DUE_SOON', now).OR[1]).toMatchObject({ responseSentAt: null, responseDeadline: { gte: new Date('2026-06-10T00:00:00Z'), lt: new Date('2026-06-14T00:00:00Z') } });
  });
});
