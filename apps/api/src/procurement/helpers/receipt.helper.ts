import type { OrderLineState, ReceiptLineInput, ReceiptResult } from '../interfaces/procurement.interface';

/** Quantities can have three decimals; comparing in thousandths avoids float surprises. */
const thousandths = (value: number) => Math.round(value * 1000);

/**
 * Works out what a delivery does to an order. More than was ordered is refused. A line with an
 * issue, or a delivery closed while something is still short, is flagged as a discrepancy.
 */
export function applyReceipt(lines: OrderLineState[], received: ReceiptLineInput[], closeShort = false): ReceiptResult {
  const byId = new Map(lines.map((line) => [line.id, line]));
  const errors: string[] = [];
  const seen = new Set<string>();
  const additions = new Map<string, number>();
  const recorded: Array<{ lineId: string; description: string; quantity: number; issue: string | null }> = [];

  for (const entry of received) {
    const line = byId.get(entry.lineId);
    if (!line) {
      errors.push('A line in this delivery is not on the order.');
      continue;
    }
    if (seen.has(entry.lineId)) {
      errors.push(`${line.description} is listed twice.`);
      continue;
    }
    seen.add(entry.lineId);
    const quantity = thousandths(entry.quantity);
    const issue = entry.issue?.trim() || null;
    if (quantity < 0) {
      errors.push(`${line.description}: the quantity cannot be negative.`);
      continue;
    }
    if (quantity === 0 && !issue) continue;
    const outstanding = thousandths(line.quantity) - thousandths(line.receivedQuantity);
    if (quantity > outstanding) {
      errors.push(`${line.description}: only ${outstanding / 1000} still to arrive, but ${quantity / 1000} was entered.`);
      continue;
    }
    additions.set(line.id, quantity);
    recorded.push({ lineId: line.id, description: line.description, quantity: quantity / 1000, issue });
  }
  if (!errors.length && !recorded.length) errors.push('Enter a quantity for at least one line.');
  if (errors.length) return { ok: false, errors, applied: null };

  const updated = lines.map((line) => ({ id: line.id, received: thousandths(line.receivedQuantity) + (additions.get(line.id) ?? 0), ordered: thousandths(line.quantity) }));
  const complete = updated.every((line) => line.received >= line.ordered);
  const short = !complete;
  const hasDiscrepancy = recorded.some((entry) => !!entry.issue) || (closeShort && short);
  return {
    ok: true,
    errors: [],
    applied: {
      lines: updated.map((line) => ({ id: line.id, receivedQuantity: line.received / 1000 })),
      recorded,
      status: complete || closeShort ? 'RECEIVED' : 'PARTIALLY_RECEIVED',
      hasDiscrepancy,
    },
  };
}

/** Share of the order, by value in pence, that has arrived. */
export function receivedPercent(lines: Array<{ quantity: number; receivedQuantity: number; unitPricePence: number }>): number {
  const total = lines.reduce((sum, line) => sum + Math.round(line.quantity * line.unitPricePence), 0);
  if (!total) {
    const quantity = lines.reduce((sum, line) => sum + line.quantity, 0);
    const received = lines.reduce((sum, line) => sum + line.receivedQuantity, 0);
    return quantity ? Math.min(100, Math.round((received / quantity) * 100)) : 0;
  }
  const received = lines.reduce((sum, line) => sum + Math.round(Math.min(line.receivedQuantity, line.quantity) * line.unitPricePence), 0);
  return Math.round((received / total) * 100);
}
