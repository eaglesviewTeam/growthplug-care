import { addMonths, datedItemState, nextReviewDue, reviewState, suggestNextDue } from './review-schedule.helper';

const d = (value: string) => new Date(`${value}T00:00:00Z`);

describe('suggestNextDue', () => {
  it('suggests two months for supervision and twelve for appraisal', () => {
    expect(suggestNextDue('SUPERVISION', d('2026-03-10')).toISOString().slice(0, 10)).toBe('2026-05-10');
    expect(suggestNextDue('APPRAISAL', d('2026-03-10')).toISOString().slice(0, 10)).toBe('2027-03-10');
  });
  it('stops at the end of a shorter month', () => expect(addMonths(d('2026-12-31'), 2).toISOString().slice(0, 10)).toBe('2027-02-28'));
});

describe('reviewState', () => {
  const today = d('2026-06-01');
  it('is not recorded without a review', () => expect(reviewState(undefined, today)).toBe('NOT_RECORDED'));
  it('uses the recorded next date over the suggestion', () => {
    expect(reviewState({ type: 'SUPERVISION', occurredAt: d('2026-01-01'), nextDueAt: d('2026-09-01') }, today)).toBe('OK');
  });
  it('falls back to the suggested interval', () => {
    expect(reviewState({ type: 'SUPERVISION', occurredAt: d('2026-01-01'), nextDueAt: null }, today)).toBe('OVERDUE');
    expect(nextReviewDue({ type: 'APPRAISAL', occurredAt: d('2026-01-01'), nextDueAt: null })?.toISOString().slice(0, 10)).toBe('2027-01-01');
  });
  it('flags due soon', () => expect(datedItemState(d('2026-06-10'), today, 14)).toBe('DUE_SOON'));
});
