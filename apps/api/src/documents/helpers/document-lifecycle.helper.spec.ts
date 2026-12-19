import { dateState, assertVersionTransition, canStartNewVersion, nextReviewDate, nextVersionLabel, sweepOutcome } from './document-lifecycle.helper';

const today = new Date('2026-06-01T00:00:00Z');
const d = (value: string) => new Date(value);

describe('assertVersionTransition', () => {
  it('lets an organisation administrator approve their own submission', () => {
    expect(assertVersionTransition('approve', { status: 'SUBMITTED', submittedById: 'a' }, 'a', true)).toBe('APPROVED');
  });
  it('moves a draft to submitted and onwards in order', () => {
    expect(assertVersionTransition('submit', { status: 'DRAFT', submittedById: null }, 'a')).toBe('SUBMITTED');
    expect(assertVersionTransition('approve', { status: 'SUBMITTED', submittedById: 'a' }, 'b')).toBe('APPROVED');
    expect(assertVersionTransition('publish', { status: 'APPROVED', submittedById: 'a' }, 'a')).toBe('PUBLISHED');
  });
  it('sends a rejected version back to draft', () => {
    expect(assertVersionTransition('reject', { status: 'SUBMITTED', submittedById: 'a' }, 'b')).toBe('DRAFT');
  });
  it('refuses a step from the wrong status', () => {
    expect(() => assertVersionTransition('publish', { status: 'DRAFT', submittedById: null }, 'a')).toThrow();
    expect(() => assertVersionTransition('submit', { status: 'PUBLISHED', submittedById: null }, 'a')).toThrow();
  });
  it('does not let the submitter approve or reject their own version', () => {
    expect(() => assertVersionTransition('approve', { status: 'SUBMITTED', submittedById: 'a' }, 'a')).toThrow();
    expect(() => assertVersionTransition('reject', { status: 'SUBMITTED', submittedById: 'a' }, 'a')).toThrow();
  });
});

describe('canStartNewVersion', () => {
  it('is blocked while a version is in the pipeline', () => {
    expect(canStartNewVersion(['PUBLISHED', 'DRAFT'])).toBe(false);
    expect(canStartNewVersion(['SUBMITTED'])).toBe(false);
    expect(canStartNewVersion(['PUBLISHED', 'SUPERSEDED'])).toBe(true);
  });
});

describe('dateState', () => {
  it('classifies review and expiry dates', () => {
    expect(dateState(null, today)).toBe('NONE');
    expect(dateState(d('2026-05-31'), today)).toBe('PAST');
    expect(dateState(d('2026-06-20'), today)).toBe('SOON');
    expect(dateState(d('2026-09-01'), today)).toBe('OK');
  });
});

describe('sweepOutcome', () => {
  it('flags a published version past its review date', () => {
    expect(sweepOutcome({ status: 'PUBLISHED', reviewDate: d('2026-05-01'), expiryDate: null }, today)).toEqual({ reviewDue: true, expired: false });
  });
  it('does not flag review twice or flag drafts', () => {
    expect(sweepOutcome({ status: 'REVIEW_DUE', reviewDate: d('2026-05-01'), expiryDate: null }, today).reviewDue).toBe(false);
    expect(sweepOutcome({ status: 'DRAFT', reviewDate: d('2026-05-01'), expiryDate: d('2026-05-01') }, today)).toEqual({ reviewDue: false, expired: false });
  });
  it('flags expiry for live versions', () => {
    expect(sweepOutcome({ status: 'REVIEW_DUE', reviewDate: null, expiryDate: d('2026-05-30') }, today).expired).toBe(true);
  });
});

describe('nextVersionLabel and nextReviewDate', () => {
  it('numbers versions', () => {
    expect(nextVersionLabel(null, false)).toBe('1.0');
    expect(nextVersionLabel('1.0', false)).toBe('1.1');
    expect(nextVersionLabel('1.4', true)).toBe('2.0');
    expect(nextVersionLabel('draft', false)).toBe('1.0');
  });
  it('adds the review cycle', () => {
    expect(nextReviewDate(d('2026-06-01'), 12)?.getUTCFullYear()).toBe(2027);
    expect(nextReviewDate(d('2026-06-01'), null)).toBeNull();
  });
});
