import type { ApproverTier } from '@growthplug-care/shared-types';

export interface ReceiptLineInput {
  lineId: string;
  quantity: number;
  issue?: string | null;
}

export interface OrderLineState {
  id: string;
  description: string;
  quantity: number;
  receivedQuantity: number;
}

export interface AppliedReceipt {
  lines: Array<{ id: string; receivedQuantity: number }>;
  /** Lines that were recorded, with the quantity and issue, for the receipt note. */
  recorded: Array<{ lineId: string; description: string; quantity: number; issue: string | null }>;
  status: 'PARTIALLY_RECEIVED' | 'RECEIVED';
  hasDiscrepancy: boolean;
}

export interface ReceiptResult {
  ok: boolean;
  errors: string[];
  applied: AppliedReceipt | null;
}

/** A value on a received order, used by the spend views and by the budget refresh. */
export interface ReceivedValue {
  receivedAt: Date;
  careHomeId: string;
  careHomeName: string;
  supplierId: string;
  supplierName: string;
  category: string;
  pence: number;
}

export interface ApproverStanding {
  userId: string;
  tier: ApproverTier;
}
