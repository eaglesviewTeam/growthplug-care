import { isActionOverdue } from './action.mapper';

const today = new Date('2026-11-20T00:00:00Z');
const yesterday = new Date('2026-11-19T00:00:00Z');

describe('isActionOverdue', () => {
  it('is overdue only while work is still to be done', () => {
    for (const status of ['OPEN', 'ASSIGNED', 'IN_PROGRESS', 'REJECTED', 'REOPENED']) expect(isActionOverdue({ status, dueDate: yesterday }, today)).toBe(true);
  });

  it('is not overdue once submitted, verified, closed or cancelled', () => {
    for (const status of ['SUBMITTED', 'VERIFIED', 'CLOSED', 'CANCELLED']) expect(isActionOverdue({ status, dueDate: yesterday }, today)).toBe(false);
  });

  it('is not overdue on the due date itself', () => {
    expect(isActionOverdue({ status: 'IN_PROGRESS', dueDate: today }, today)).toBe(false);
  });
});
