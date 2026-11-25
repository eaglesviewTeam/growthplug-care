import { randomUUID } from 'crypto';

/**
 * An id that sorts in the order lines were entered. Lines have no position column, so the first eight
 * characters carry the position and the rest stays random; ordering by id then keeps the order on the page.
 */
export function orderedLineId(position: number): string {
  return `${position.toString(16).padStart(8, '0')}${randomUUID().slice(8)}`;
}
