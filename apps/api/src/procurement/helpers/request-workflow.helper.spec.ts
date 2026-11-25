import { canTransition, isEditable, statusFromOrders, withinApprovedTotal } from './request-workflow.helper';

describe('request workflow', () => {
  it('follows draft, submitted, approved, ordered, received', () => {
    expect(canTransition('DRAFT', 'SUBMITTED')).toBe(true);
    expect(canTransition('SUBMITTED', 'APPROVED')).toBe(true);
    expect(canTransition('APPROVED', 'ORDERED')).toBe(true);
    expect(canTransition('ORDERED', 'RECEIVED')).toBe(true);
  });

  it('does not skip approval or reopen an ended request', () => {
    expect(canTransition('DRAFT', 'APPROVED')).toBe(false);
    expect(canTransition('SUBMITTED', 'ORDERED')).toBe(false);
    expect(canTransition('REJECTED', 'SUBMITTED')).toBe(false);
    expect(canTransition('RECEIVED', 'CANCELLED')).toBe(false);
    expect(canTransition('PARTIALLY_RECEIVED', 'CANCELLED')).toBe(false);
  });

  it('only lets a draft be edited', () => {
    expect(isEditable('DRAFT')).toBe(true);
    expect(isEditable('SUBMITTED')).toBe(false);
  });

  it('takes its status from its orders', () => {
    expect(statusFromOrders([])).toBe('APPROVED');
    expect(statusFromOrders([{ status: 'CANCELLED' }])).toBe('APPROVED');
    expect(statusFromOrders([{ status: 'SENT' }])).toBe('ORDERED');
    expect(statusFromOrders([{ status: 'SENT' }, { status: 'PARTIALLY_RECEIVED' }])).toBe('PARTIALLY_RECEIVED');
    expect(statusFromOrders([{ status: 'RECEIVED' }, { status: 'SENT' }])).toBe('PARTIALLY_RECEIVED');
    expect(statusFromOrders([{ status: 'RECEIVED' }, { status: 'CANCELLED' }])).toBe('RECEIVED');
  });

  it('allows a small overrun on what was approved', () => {
    expect(withinApprovedTotal(10_000, 0, 11_000, 10)).toBe(true);
    expect(withinApprovedTotal(10_000, 0, 11_001, 10)).toBe(false);
    expect(withinApprovedTotal(10_000, 6_000, 5_000, 10)).toBe(true);
    expect(withinApprovedTotal(10_000, 6_000, 5_001, 10)).toBe(false);
  });
});
