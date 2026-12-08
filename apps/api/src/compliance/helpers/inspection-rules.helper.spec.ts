import type { RequestUser } from '@growthplug-care/shared-types';
import { canDecide, canRespond, canReview, occurrenceDate, teamProblem, type InspectionAccessRow } from './inspection-rules.helper';

const user = (id: string, keys: string[] = []): RequestUser => ({ id, organisationId: 'org', name: id, access: { organisation: keys, homes: {}, allHomeIds: ['home'] } } as unknown as RequestUser);
const row = (overrides: Partial<InspectionAccessRow> = {}): InspectionAccessRow => ({ status: 'IN_PROGRESS', type: 'PERIODIC', careHomeId: 'home', leadId: 'lead', memberIds: ['member'], reviewerId: 'reviewer', approverId: 'approver', submittedById: null, ...overrides });

describe('inspection workflow rules', () => {
  it('lets the lead and team members answer while it is open, but not others', () => {
    expect(canRespond(user('lead'), row())).toBe(true);
    expect(canRespond(user('member'), row())).toBe(true);
    expect(canRespond(user('stranger'), row())).toBe(false);
    expect(canRespond(user('lead'), row({ status: 'PENDING_REVIEW' }))).toBe(false);
  });

  it('sends a submitted inspection to the named reviewer, then the named approver', () => {
    expect(canReview(user('reviewer'), row({ status: 'PENDING_REVIEW' }))).toBe(true);
    expect(canReview(user('approver'), row({ status: 'PENDING_REVIEW' }))).toBe(false);
    expect(canDecide(user('approver'), row({ status: 'PENDING_APPROVAL' }))).toBe(true);
    expect(canDecide(user('reviewer'), row({ status: 'PENDING_APPROVAL' }))).toBe(false);
  });

  it('lets anyone who may approve decide an older inspection with no reviewer, except its lead', () => {
    const legacy = row({ status: 'PENDING_REVIEW', reviewerId: null, approverId: null, submittedById: 'lead' });
    expect(canDecide(user('manager', ['compliance:approve']), legacy)).toBe(true);
    expect(canDecide(user('lead', ['compliance:approve']), legacy)).toBe(false);
  });
});

describe('teamProblem', () => {
  it('needs only a lead for a one-off trial', () => {
    expect(teamProblem('ONE_OFF_TRIAL', { leadId: 'lead' })).toBeNull();
  });

  it('needs a reviewer and an approver, all three different people, for anything else', () => {
    expect(teamProblem('PERIODIC', { leadId: 'lead', approverId: 'approver' })).toContain('reviewer');
    expect(teamProblem('PERIODIC', { leadId: 'lead', reviewerId: 'lead', approverId: 'approver' })).toContain('other than the lead');
    expect(teamProblem('FOLLOW_UP', { leadId: 'lead', reviewerId: 'same', approverId: 'same' })).toContain('other than the reviewer');
    expect(teamProblem('PERIODIC', { leadId: 'lead', reviewerId: 'reviewer', approverId: 'approver' })).toBeNull();
  });
});

describe('occurrenceDate', () => {
  const start = new Date('2027-01-31T00:00:00Z');
  it('moves by weeks, months, quarters and years', () => {
    expect(occurrenceDate(start, { frequency: 'WEEKLY', interval: 2 }, 1).toISOString().slice(0, 10)).toBe('2027-02-14');
    expect(occurrenceDate(start, { frequency: 'QUARTERLY', interval: 1 }, 1).toISOString().slice(0, 10)).toBe('2027-04-30');
    expect(occurrenceDate(start, { frequency: 'YEARLY', interval: 1 }, 2).toISOString().slice(0, 10)).toBe('2029-01-31');
  });

  it('keeps the 31st on the last day of a shorter month', () => {
    expect(occurrenceDate(start, { frequency: 'MONTHLY', interval: 1 }, 1).toISOString().slice(0, 10)).toBe('2027-02-28');
    expect(occurrenceDate(start, { frequency: 'MONTHLY', interval: 1 }, 2).toISOString().slice(0, 10)).toBe('2027-03-31');
  });
});
