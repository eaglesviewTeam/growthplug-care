import type { ComplaintStatus } from '@growthplug-care/shared-types';
import { REOPENABLE_COMPLAINT_STATUSES } from '../constants/complaint.constants';

/** The only forward step from each status. */
export const NEXT_STEP: Record<ComplaintStatus, ComplaintStatus | null> = {
  RECEIVED: 'ACKNOWLEDGED',
  ACKNOWLEDGED: 'ASSIGNED',
  ASSIGNED: 'INVESTIGATION',
  INVESTIGATION: 'RESPONSE',
  RESPONSE: 'RESOLVED',
  RESOLVED: 'CLOSED',
  CLOSED: null,
};

/**
 * Steps are recorded in order. The one shortcut: a complaint that was acknowledged before it reached the
 * Received status can be assigned straight away.
 */
export function canTransition(from: ComplaintStatus, to: ComplaintStatus, acknowledged: boolean): boolean {
  if (NEXT_STEP[from] === to) return true;
  return from === 'RECEIVED' && to === 'ASSIGNED' && acknowledged;
}

export function canReopen(status: ComplaintStatus): boolean {
  return (REOPENABLE_COMPLAINT_STATUSES as readonly string[]).includes(status);
}
