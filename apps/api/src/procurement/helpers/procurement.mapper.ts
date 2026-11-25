import type { Prisma } from '@growthplug-care/db';
import {
  fromPence,
  lineTotalPence,
  requiredApproverTier,
  toPence,
  type PurchaseOrderLineView,
  type PurchaseOrderStatus,
  type PurchaseOrderSummary,
  type PurchaseRequestLineView,
  type PurchaseRequestStatus,
  type PurchaseRequestSummary,
  type SupplierStatus,
  type SupplierView,
} from '@growthplug-care/shared-types';
import { deliveryState } from './delivery-state.helper';
import { receivedPercent } from './receipt.helper';

export type Money = Prisma.Decimal | number | string | null | undefined;

/** A Decimal column as pounds. Stored values have two decimals, so this is exact. */
export const pounds = (value: Money): number => fromPence(toPence(value == null ? 0 : value.toString()));
export const quantityOf = (value: Money): number => Number(value == null ? 0 : value.toString());

export const REQUEST_INCLUDE = {
  careHome: { select: { name: true } },
} as const;

export const ORDER_INCLUDE = {
  careHome: { select: { name: true } },
  supplier: { select: { name: true } },
  request: { select: { reference: true, budgetCategory: true } },
  lines: { orderBy: { id: 'asc' as const } },
} as const;

interface RequestRow {
  id: string;
  reference: string;
  careHomeId: string;
  careHome: { name: string };
  title: string;
  status: string;
  requestedById: string;
  totalEstimate: Money;
  budgetCategory: string | null;
  neededBy: Date | null;
  submittedAt: Date | null;
  createdAt: Date;
}

export function toRequestSummary(row: RequestRow, names: Map<string, string>): PurchaseRequestSummary {
  const total = toPence(row.totalEstimate?.toString());
  return {
    id: row.id,
    reference: row.reference,
    careHomeId: row.careHomeId,
    careHomeName: row.careHome.name,
    title: row.title,
    status: row.status as PurchaseRequestStatus,
    requestedById: row.requestedById,
    requestedByName: names.get(row.requestedById) ?? 'Unknown',
    totalEstimate: fromPence(total),
    budgetCategory: row.budgetCategory,
    neededBy: row.neededBy?.toISOString() ?? null,
    submittedAt: row.submittedAt?.toISOString() ?? null,
    createdAt: row.createdAt.toISOString(),
    requiredApprover: requiredApproverTier(total),
  };
}

export function toRequestLine(line: { id: string; description: string; quantity: Money; unit: string | null; unitPrice: Money }): PurchaseRequestLineView {
  const unitPrice = pounds(line.unitPrice);
  return {
    id: line.id,
    description: line.description,
    quantity: quantityOf(line.quantity),
    unit: line.unit,
    unitPrice,
    lineTotal: fromPence(lineTotalPence(quantityOf(line.quantity), unitPrice)),
  };
}

interface OrderRow {
  id: string;
  reference: string;
  careHomeId: string;
  careHome: { name: string };
  supplierId: string;
  supplier: { name: string };
  status: string;
  total: Money;
  orderedAt: Date | null;
  expectedAt: Date | null;
  requestId: string | null;
  request: { reference: string } | null;
  lines: Array<{ quantity: Money; receivedQuantity: Money; unitPrice: Money }>;
}

export function toOrderSummary(row: OrderRow, now = new Date()): PurchaseOrderSummary {
  return {
    id: row.id,
    reference: row.reference,
    careHomeId: row.careHomeId,
    careHomeName: row.careHome.name,
    supplierId: row.supplierId,
    supplierName: row.supplier.name,
    status: row.status as PurchaseOrderStatus,
    total: pounds(row.total),
    orderedAt: row.orderedAt?.toISOString() ?? null,
    expectedAt: row.expectedAt?.toISOString() ?? null,
    requestId: row.requestId,
    requestReference: row.request?.reference ?? null,
    deliveryState: deliveryState(row, now),
    receivedPercent: receivedPercent(row.lines.map((line) => ({ quantity: quantityOf(line.quantity), receivedQuantity: quantityOf(line.receivedQuantity), unitPricePence: toPence(line.unitPrice?.toString()) }))),
  };
}

export function toOrderLine(line: { id: string; description: string; quantity: Money; unit: string | null; unitPrice: Money; receivedQuantity: Money }): PurchaseOrderLineView {
  const quantity = quantityOf(line.quantity);
  const received = quantityOf(line.receivedQuantity);
  return {
    id: line.id,
    description: line.description,
    quantity,
    unit: line.unit,
    unitPrice: pounds(line.unitPrice),
    receivedQuantity: received,
    outstandingQuantity: Math.max(0, Math.round((quantity - received) * 1000) / 1000),
  };
}

export function toSupplierView(
  row: { id: string; name: string; category: string | null; contactName: string | null; email: string | null; phone: string | null; address: string | null; status: string; rating: number | null; paymentTerms: string | null; notes: string | null; approvedById: string | null; approvedAt: Date | null; createdAt: Date },
  names: Map<string, string>,
  canApprove: boolean,
): SupplierView {
  return {
    id: row.id,
    name: row.name,
    category: row.category,
    contactName: row.contactName,
    email: row.email,
    phone: row.phone,
    address: row.address,
    status: row.status as SupplierStatus,
    rating: row.rating,
    paymentTerms: row.paymentTerms,
    notes: row.notes,
    approvedByName: row.approvedById ? (names.get(row.approvedById) ?? null) : null,
    approvedAt: row.approvedAt?.toISOString() ?? null,
    createdAt: row.createdAt.toISOString(),
    canApprove: canApprove && row.status !== 'APPROVED',
  };
}
