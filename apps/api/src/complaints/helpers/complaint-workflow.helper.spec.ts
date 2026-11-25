import { COMPLAINT_STATUSES, type ComplaintStatus } from '@growthplug-care/shared-types';
import { canReopen, canTransition } from './complaint-workflow.helper';

describe('complaint workflow', () => {
  it('allows each step in order', () => {
    const order: ComplaintStatus[] = ['RECEIVED', 'ACKNOWLEDGED', 'ASSIGNED', 'INVESTIGATION', 'RESPONSE', 'RESOLVED', 'CLOSED'];
    for (let index = 0; index < order.length - 1; index++) expect(canTransition(order[index], order[index + 1], false)).toBe(true);
  });

  it('refuses skipping, going backwards and moving on from closed', () => {
    expect(canTransition('RECEIVED', 'INVESTIGATION', true)).toBe(false);
    expect(canTransition('ASSIGNED', 'ACKNOWLEDGED', true)).toBe(false);
    expect(canTransition('INVESTIGATION', 'RESOLVED', true)).toBe(false);
    for (const status of COMPLAINT_STATUSES) expect(canTransition('CLOSED', status, true)).toBe(false);
  });

  it('lets an already acknowledged complaint be assigned from received, and only then', () => {
    expect(canTransition('RECEIVED', 'ASSIGNED', true)).toBe(true);
    expect(canTransition('RECEIVED', 'ASSIGNED', false)).toBe(false);
  });

  it('reopens only finished complaints', () => {
    expect(COMPLAINT_STATUSES.filter(canReopen)).toEqual(['RESOLVED', 'CLOSED']);
  });
});
