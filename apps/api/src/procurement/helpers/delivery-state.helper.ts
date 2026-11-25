import type { DeliveryState } from '@growthplug-care/shared-types';
import { DELIVERY_DUE_SOON_DAYS } from '../constants/procurement.constants';

const DAY = 86_400_000;
const startOfUtcDay = (date: Date) => new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));

/** Whether goods that are still to arrive are on time. Orders not yet sent, or finished, are not tracked. */
export function deliveryState(order: { status: string; expectedAt: Date | null }, now = new Date()): DeliveryState {
  if (order.status === 'RECEIVED' || order.status === 'CANCELLED') return 'DONE';
  if (order.status === 'DRAFT' || !order.expectedAt) return 'ON_TRACK';
  const today = startOfUtcDay(now).getTime();
  const expected = startOfUtcDay(order.expectedAt).getTime();
  if (expected < today) return 'OVERDUE';
  if (expected - today <= DELIVERY_DUE_SOON_DAYS * DAY) return 'DUE_SOON';
  return 'ON_TRACK';
}
