import type { PurchaseRequestStatus } from '@growthplug-care/shared-types';

/** Where a request may go next. Rejected, received and cancelled are the end of the road. */
export const REQUEST_TRANSITIONS: Record<PurchaseRequestStatus, PurchaseRequestStatus[]> = {
  DRAFT: ['SUBMITTED', 'CANCELLED'],
  SUBMITTED: ['APPROVED', 'REJECTED', 'CANCELLED'],
  APPROVED: ['ORDERED', 'CANCELLED'],
  ORDERED: ['PARTIALLY_RECEIVED', 'RECEIVED', 'CANCELLED'],
  PARTIALLY_RECEIVED: ['RECEIVED'],
  REJECTED: [],
  RECEIVED: [],
  CANCELLED: [],
};

export function canTransition(from: PurchaseRequestStatus, to: PurchaseRequestStatus): boolean {
  return REQUEST_TRANSITIONS[from].includes(to);
}

/** Lines and details can only change before anyone has been asked to approve. */
export function isEditable(status: PurchaseRequestStatus): boolean {
  return status === 'DRAFT';
}

/**
 * The status a request takes once its (non-cancelled) orders are known. Nothing ordered yet
 * leaves it as approved; goods on some orders makes it partly received; all received completes it.
 */
export function statusFromOrders(orders: Array<{ status: string }>): PurchaseRequestStatus {
  const live = orders.filter((order) => order.status !== 'CANCELLED');
  if (!live.length) return 'APPROVED';
  if (live.every((order) => order.status === 'RECEIVED')) return 'RECEIVED';
  if (live.some((order) => order.status === 'RECEIVED' || order.status === 'PARTIALLY_RECEIVED')) return 'PARTIALLY_RECEIVED';
  return 'ORDERED';
}

/** True while a new order is still within what was approved, plus the allowed tolerance. */
export function withinApprovedTotal(approvedPence: number, alreadyOrderedPence: number, newOrderPence: number, tolerancePercent: number): boolean {
  const ceiling = approvedPence + Math.round((approvedPence * tolerancePercent) / 100);
  return alreadyOrderedPence + newOrderPence <= ceiling;
}
