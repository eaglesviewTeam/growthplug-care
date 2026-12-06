import { approvalBlocker, canMovePlan, canReviewPlan, editBlocker, newVersionBlocker, nextVersionFrom, resolveReviewDate } from './care-plan-workflow.helper';

describe('plan transitions', () => {
  it('allows only the lifecycle moves', () => {
    expect(canMovePlan('DRAFT', 'ACTIVE')).toBe(true);
    expect(canMovePlan('ACTIVE', 'UNDER_REVIEW')).toBe(true);
    expect(canMovePlan('UNDER_REVIEW', 'ACTIVE')).toBe(true);
    expect(canMovePlan('DRAFT', 'UNDER_REVIEW')).toBe(false);
    expect(canMovePlan('ARCHIVED', 'ACTIVE')).toBe(false);
  });
});

describe('approvalBlocker', () => {
  it('needs a draft and a different approver', () => {
    expect(approvalBlocker({ status: 'DRAFT', authorId: 'a' }, 'b')).toBeNull();
    expect(approvalBlocker({ status: 'DRAFT', authorId: 'a' }, 'a')).toMatch(/different person/);
    expect(approvalBlocker({ status: 'ACTIVE', authorId: 'a' }, 'b')).toMatch(/draft/);
  });
});

describe('editing and versions', () => {
  it('edits drafts only', () => {
    expect(editBlocker({ status: 'DRAFT' })).toBeNull();
    expect(editBlocker({ status: 'ACTIVE' })).toMatch(/new version/);
  });
  it('starts a new version only from a plan in use with no newer draft', () => {
    expect(newVersionBlocker({ status: 'ACTIVE' }, null)).toBeNull();
    expect(newVersionBlocker({ status: 'UNDER_REVIEW' }, null)).toBeNull();
    expect(newVersionBlocker({ status: 'DRAFT' }, null)).toMatch(/in use/);
    expect(newVersionBlocker({ status: 'ACTIVE' }, 'CP-2026-0002')).toMatch(/CP-2026-0002/);
  });
  it('numbers the next version and points back at the old one', () => {
    expect(nextVersionFrom({ id: 'plan-1', versionNumber: 2 })).toEqual({ versionNumber: 3, supersedesId: 'plan-1' });
  });
  it('lets a review happen only while the plan is in use', () => {
    expect(canReviewPlan('ACTIVE')).toBe(true);
    expect(canReviewPlan('UNDER_REVIEW')).toBe(true);
    expect(canReviewPlan('DRAFT')).toBe(false);
  });
});

describe('resolveReviewDate', () => {
  const from = new Date('2026-03-01T00:00:00Z');
  it('defaults by domain', () => {
    expect(resolveReviewDate(null, 'Skin integrity', from)).toEqual({ date: new Date('2026-03-31T00:00:00Z') });
    expect(resolveReviewDate(undefined, 'End of life', from)).toEqual({ date: new Date('2026-03-15T00:00:00Z') });
  });
  it('refuses dates in the past or more than a month away', () => {
    expect(resolveReviewDate(new Date('2026-02-01T00:00:00Z'), 'Other', from)).toHaveProperty('error');
    expect(resolveReviewDate(new Date('2028-01-01T00:00:00Z'), 'Other', from)).toHaveProperty('error');
    expect(resolveReviewDate(new Date('2026-03-20T00:00:00Z'), 'Other', from)).toEqual({ date: new Date('2026-03-20T00:00:00Z') });
  });
});
