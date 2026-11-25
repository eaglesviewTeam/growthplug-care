import { assessContract, daysBetween, milestoneFor, milestoneToSend, noticeByDate, termEnd } from './contract-status.helper';

const today = new Date('2026-06-01T09:00:00Z');
const contract = (overrides: Partial<Parameters<typeof assessContract>[0]> = {}) => ({
  status: 'ACTIVE',
  startDate: new Date('2025-01-01T00:00:00Z'),
  endDate: new Date('2027-06-01T00:00:00Z'),
  renewalDate: null,
  noticeDays: 30,
  autoRenews: false,
  ...overrides,
});

describe('contract term and notice date', () => {
  it('uses the end date, or the renewal date for a contract that rolls over', () => {
    expect(termEnd(contract())?.toISOString()).toBe('2027-06-01T00:00:00.000Z');
    expect(termEnd(contract({ autoRenews: true, renewalDate: new Date('2026-09-01T00:00:00Z') }))?.toISOString()).toBe('2026-09-01T00:00:00.000Z');
    expect(termEnd(contract({ endDate: null, renewalDate: new Date('2026-09-01T00:00:00Z') }))?.toISOString()).toBe('2026-09-01T00:00:00.000Z');
  });

  it('counts the notice period back from the end', () => {
    expect(noticeByDate(contract({ endDate: new Date('2026-09-30T00:00:00Z'), noticeDays: 90 }))?.toISOString().slice(0, 10)).toBe('2026-07-02');
  });

  it('counts whole days ignoring the time', () => expect(daysBetween(new Date('2026-06-01T23:59:00Z'), new Date('2026-06-02T00:01:00Z'))).toBe(1));
});

describe('assessContract', () => {
  it('is active when the term ends in more than 90 days', () => expect(assessContract(contract(), today).status).toBe('ACTIVE'));

  it('is expiring within 90 days of the end', () => {
    // 30 August is exactly 90 days after 1 June.
    expect(assessContract(contract({ endDate: new Date('2026-08-30T00:00:00Z') }), today).status).toBe('EXPIRING');
    expect(assessContract(contract({ endDate: new Date('2026-08-31T00:00:00Z') }), today).status).toBe('ACTIVE');
  });

  it('is expired once the end has passed, unless it rolls over', () => {
    const past = new Date('2026-05-31T00:00:00Z');
    expect(assessContract(contract({ endDate: past }), today)).toMatchObject({ status: 'EXPIRED', milestone: 'EXPIRED' });
    expect(assessContract(contract({ endDate: null, renewalDate: past, autoRenews: true }), today)).toMatchObject({ status: 'ACTIVE', milestone: null });
  });

  it('keeps a terminated contract terminated and a contract with no end active', () => {
    expect(assessContract(contract({ status: 'TERMINATED', endDate: new Date('2020-01-01T00:00:00Z') }), today)).toMatchObject({ status: 'TERMINATED', milestone: null });
    expect(assessContract(contract({ endDate: null }), today)).toMatchObject({ status: 'ACTIVE', milestone: null });
  });
});

describe('milestones', () => {
  it('picks the most urgent one reached', () => {
    expect(milestoneFor(120)).toBeNull();
    expect(milestoneFor(90)).toBe('NOTICE_90');
    expect(milestoneFor(61)).toBe('NOTICE_90');
    expect(milestoneFor(60)).toBe('NOTICE_60');
    expect(milestoneFor(31)).toBe('NOTICE_60');
    expect(milestoneFor(30)).toBe('NOTICE_30');
    expect(milestoneFor(0)).toBe('NOTICE_30');
    expect(milestoneFor(-1)).toBe('NOTICE_PASSED');
    expect(milestoneFor(null)).toBeNull();
  });

  it('only sends a milestone once', () => {
    const assessment = assessContract(contract({ endDate: new Date('2026-07-15T00:00:00Z') }), today);
    expect(assessment.milestone).toBe('NOTICE_30');
    expect(milestoneToSend(assessment, new Set())).toBe('NOTICE_30');
    expect(milestoneToSend(assessment, new Set(['NOTICE_30']))).toBeNull();
    expect(milestoneToSend(assessment, new Set(['NOTICE_60']))).toBe('NOTICE_30');
  });
});
