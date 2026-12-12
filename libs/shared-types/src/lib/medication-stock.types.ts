export const STOCK_MOVEMENT_KINDS = ['RECEIVED', 'USED', 'DISPOSED', 'ADJUSTED'] as const;
export type StockMovementKind = (typeof STOCK_MOVEMENT_KINDS)[number];

export const STOCK_MOVEMENT_LABELS: Record<StockMovementKind, string> = {
  RECEIVED: 'Received',
  USED: 'Used or given',
  DISPOSED: 'Disposed of',
  ADJUSTED: 'Corrected after a count',
};

/** Movements that take stock out; the amount is entered as a positive number. */
export const STOCK_OUT_KINDS: readonly StockMovementKind[] = ['USED', 'DISPOSED'];

/** Medicines that must be counted by two people. */
export const CONTROLLED_DRUG_NOTE = 'Controlled drugs must be counted and recorded with a second person, who checks every change.';

export interface MedicationStockView {
  id: string;
  medicationId: string;
  medicationName: string;
  dose: string | null;
  residentId: string;
  residentName: string;
  careHomeId: string;
  isControlled: boolean;
  quantity: number;
  unit: string;
  reorderLevel: number | null;
  isLow: boolean;
}

export interface StockMovementView {
  id: string;
  kind: StockMovementKind;
  change: number;
  balanceAfter: number;
  reason: string | null;
  recordedByName: string;
  recordedAt: string;
  witnessName: string | null;
}

export interface MedicationStockDetail extends MedicationStockView {
  movements: StockMovementView[];
}
