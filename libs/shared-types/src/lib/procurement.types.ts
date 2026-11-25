import type { ActivityView } from './platform-services.types';

export const PROCUREMENT_CURRENCY = 'GBP';

export const SUPPLIER_STATUSES = ['PENDING', 'APPROVED', 'SUSPENDED'] as const;
export type SupplierStatus = (typeof SUPPLIER_STATUSES)[number];

export const PURCHASE_REQUEST_STATUSES = ['DRAFT', 'SUBMITTED', 'APPROVED', 'REJECTED', 'ORDERED', 'PARTIALLY_RECEIVED', 'RECEIVED', 'CANCELLED'] as const;
export type PurchaseRequestStatus = (typeof PURCHASE_REQUEST_STATUSES)[number];

export const PURCHASE_ORDER_STATUSES = ['DRAFT', 'SENT', 'PARTIALLY_RECEIVED', 'RECEIVED', 'CANCELLED'] as const;
export type PurchaseOrderStatus = (typeof PURCHASE_ORDER_STATUSES)[number];

/** Where a purchase or budget line is charged. Shared by requests, budgets and spend reports. */
export const BUDGET_CATEGORIES = [
  'Care supplies',
  'Catering and food',
  'Cleaning and housekeeping',
  'Maintenance and repairs',
  'Medical supplies',
  'Equipment',
  'IT and software',
  'Utilities',
  'Staffing and agency',
  'Training',
  'Transport',
  'Other',
] as const;

export const SUPPLIER_CATEGORIES = ['Food and catering', 'Cleaning supplies', 'Medical and care supplies', 'Maintenance and trades', 'Equipment', 'IT and telecoms', 'Utilities', 'Professional services', 'Other'] as const;

/** Where in the organisation an approver holds the permission, which sets how much they may approve. */
export const APPROVER_TIERS = ['HOME', 'REGION', 'ORGANISATION'] as const;
export type ApproverTier = (typeof APPROVER_TIERS)[number];

/** Totals up to the first limit can be approved by any approver; up to the second by regional approvers; above it by organisation-wide approvers only. */
export const HOME_APPROVAL_LIMIT_PENCE = 50_000;
export const REGION_APPROVAL_LIMIT_PENCE = 500_000;

export const DELIVERY_STATES = ['ON_TRACK', 'DUE_SOON', 'OVERDUE', 'DONE'] as const;
export type DeliveryState = (typeof DELIVERY_STATES)[number];

// ── money ───────────────────────────────────────────────────────────────────
/** Pounds to whole pence. Amounts here only ever have two decimal places, so rounding is exact. */
export function toPence(pounds: number | string | null | undefined): number {
  const value = Number(pounds ?? 0);
  if (!Number.isFinite(value)) return 0;
  return Math.round((value + Number.EPSILON) * 100);
}

export function fromPence(pence: number): number {
  return Math.round(pence) / 100;
}

/** One line's total in pence: quantity (up to three decimals) times the unit price. */
export function lineTotalPence(quantity: number | string, unitPrice: number | string): number {
  return Math.round(Number(quantity) * toPence(unitPrice));
}

export function sumLinesPence(lines: Array<{ quantity: number | string; unitPrice: number | string }>): number {
  return lines.reduce((total, line) => total + lineTotalPence(line.quantity, line.unitPrice), 0);
}

export function formatPounds(pounds: number | string | null | undefined): string {
  return new Intl.NumberFormat('en-GB', { style: 'currency', currency: PROCUREMENT_CURRENCY }).format(Number(pounds ?? 0));
}

// ── approval limits ─────────────────────────────────────────────────────────
/** The lowest level of approver who may approve a total. */
export function requiredApproverTier(totalPence: number): ApproverTier {
  if (totalPence <= HOME_APPROVAL_LIMIT_PENCE) return 'HOME';
  if (totalPence <= REGION_APPROVAL_LIMIT_PENCE) return 'REGION';
  return 'ORGANISATION';
}

export function canApproveTotal(tier: ApproverTier | null, totalPence: number): boolean {
  if (!tier) return false;
  return APPROVER_TIERS.indexOf(tier) >= APPROVER_TIERS.indexOf(requiredApproverTier(totalPence));
}

export const APPROVER_TIER_LABELS: Record<ApproverTier, string> = {
  HOME: 'Any approver',
  REGION: 'A regional or organisation approver',
  ORGANISATION: 'An organisation-wide approver',
};

// ── views ───────────────────────────────────────────────────────────────────
export interface SupplierView {
  id: string;
  name: string;
  category: string | null;
  contactName: string | null;
  email: string | null;
  phone: string | null;
  address: string | null;
  status: SupplierStatus;
  rating: number | null;
  paymentTerms: string | null;
  notes: string | null;
  approvedByName: string | null;
  approvedAt: string | null;
  createdAt: string;
  canApprove: boolean;
}

export interface PurchaseRequestLineView {
  id: string;
  description: string;
  quantity: number;
  unit: string | null;
  unitPrice: number;
  lineTotal: number;
}

export interface PurchaseRequestSummary {
  id: string;
  reference: string;
  careHomeId: string;
  careHomeName: string;
  title: string;
  status: PurchaseRequestStatus;
  requestedById: string;
  requestedByName: string;
  totalEstimate: number;
  budgetCategory: string | null;
  neededBy: string | null;
  submittedAt: string | null;
  createdAt: string;
  requiredApprover: ApproverTier;
}

export interface LinkedOrderView {
  id: string;
  reference: string;
  status: PurchaseOrderStatus;
  supplierName: string;
  total: number;
}

export interface PurchaseRequestDetail extends PurchaseRequestSummary {
  justification: string | null;
  lines: PurchaseRequestLineView[];
  approvedByName: string | null;
  approvedAt: string | null;
  decisionComments: string | null;
  orders: LinkedOrderView[];
  /** What the viewer may do now, worked out on the server. */
  permissions: {
    canEdit: boolean;
    canSubmit: boolean;
    canApprove: boolean;
    canReject: boolean;
    canCancel: boolean;
    canOrder: boolean;
    /** Why the viewer cannot approve, when they hold the permission but cannot approve this one. */
    approveBlockedReason: string | null;
  };
}

export interface PurchaseOrderSummary {
  id: string;
  reference: string;
  careHomeId: string;
  careHomeName: string;
  supplierId: string;
  supplierName: string;
  status: PurchaseOrderStatus;
  total: number;
  orderedAt: string | null;
  expectedAt: string | null;
  requestId: string | null;
  requestReference: string | null;
  deliveryState: DeliveryState;
  receivedPercent: number;
}

export interface PurchaseOrderLineView {
  id: string;
  description: string;
  quantity: number;
  unit: string | null;
  unitPrice: number;
  receivedQuantity: number;
  outstandingQuantity: number;
}

export interface GoodsReceiptView {
  id: string;
  receivedAt: string;
  receivedByName: string;
  notes: string | null;
  hasDiscrepancy: boolean;
  lines: Array<{ lineId: string; description: string; quantity: number; issue: string | null }>;
}

export interface PurchaseOrderDetail extends PurchaseOrderSummary {
  notes: string | null;
  budgetCategory: string | null;
  lines: PurchaseOrderLineView[];
  receipts: GoodsReceiptView[];
  permissions: { canEdit: boolean; canSend: boolean; canReceive: boolean; canCancel: boolean };
}

export interface ProcurementStats {
  pendingApprovals: number;
  openOrders: number;
  overdueDeliveries: number;
  spendThisMonth: number;
}

export interface SpendTotal {
  total: number;
}

export interface ProcurementSpend {
  totalSpend: number;
  byHome: Array<SpendTotal & { careHomeId: string; careHomeName: string }>;
  byCategory: Array<SpendTotal & { category: string }>;
  bySupplier: Array<SpendTotal & { supplierId: string; supplierName: string }>;
  byMonth: Array<SpendTotal & { month: string }>;
}

export type ProcurementActivity = ActivityView;
