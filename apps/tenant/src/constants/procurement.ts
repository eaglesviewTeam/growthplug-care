import {
  BUDGET_CATEGORIES,
  PURCHASE_ORDER_STATUSES,
  PURCHASE_REQUEST_STATUSES,
  SUPPLIER_CATEGORIES,
  SUPPLIER_STATUSES,
} from '@growthplug-care/shared-types';
import type { LineForm, ProcurementTab, RequestDecisionMode, SupplierForm } from '../interfaces/procurement.interface';

type Tone = 'g' | 'a' | 'r' | 'b' | 'n';

/** Words as well as colour, so the state is clear without seeing the colour. */
export const REQUEST_STATUS_TONES: Record<string, { tone: Tone; label: string }> = {
  DRAFT: { tone: 'n', label: 'Draft' },
  SUBMITTED: { tone: 'b', label: 'Waiting for approval' },
  APPROVED: { tone: 'g', label: 'Approved: ready to order' },
  REJECTED: { tone: 'r', label: 'Not approved' },
  ORDERED: { tone: 'a', label: 'Ordered' },
  PARTIALLY_RECEIVED: { tone: 'a', label: 'Part delivered' },
  RECEIVED: { tone: 'g', label: 'Received' },
  CANCELLED: { tone: 'n', label: 'Cancelled' },
};

export const ORDER_STATUS_TONES: Record<string, { tone: Tone; label: string }> = {
  DRAFT: { tone: 'n', label: 'Draft' },
  SENT: { tone: 'b', label: 'Sent to supplier' },
  PARTIALLY_RECEIVED: { tone: 'a', label: 'Part delivered' },
  RECEIVED: { tone: 'g', label: 'Received' },
  CANCELLED: { tone: 'n', label: 'Cancelled' },
};

export const DELIVERY_STATE_TONES: Record<string, { tone: Tone; label: string }> = {
  ON_TRACK: { tone: 'g', label: 'On track' },
  DUE_SOON: { tone: 'a', label: 'Due soon' },
  OVERDUE: { tone: 'r', label: 'Overdue' },
  DONE: { tone: 'n', label: 'Finished' },
};

export const SUPPLIER_STATUS_TONES: Record<string, { tone: Tone; label: string }> = {
  PENDING: { tone: 'b', label: 'Waiting for approval' },
  APPROVED: { tone: 'g', label: 'Approved' },
  SUSPENDED: { tone: 'r', label: 'Suspended' },
};

export const REQUEST_STATUS_OPTIONS = PURCHASE_REQUEST_STATUSES.map((value) => ({ value, label: REQUEST_STATUS_TONES[value].label }));
export const ORDER_STATUS_OPTIONS = PURCHASE_ORDER_STATUSES.map((value) => ({ value, label: ORDER_STATUS_TONES[value].label }));
export const SUPPLIER_STATUS_OPTIONS = SUPPLIER_STATUSES.map((value) => ({ value, label: SUPPLIER_STATUS_TONES[value].label }));
export const BUDGET_CATEGORY_OPTIONS = BUDGET_CATEGORIES.map((value) => ({ value, label: value }));
export const SUPPLIER_CATEGORY_OPTIONS = SUPPLIER_CATEGORIES.map((value) => ({ value, label: value }));
export const DELIVERY_OPTIONS = [
  { value: 'OVERDUE', label: 'Overdue' },
  { value: 'DUE_SOON', label: 'Due soon' },
  { value: 'ON_TRACK', label: 'On track' },
];
export const RATING_OPTIONS = [1, 2, 3, 4, 5].map((value) => ({ value: String(value), label: `${value} of 5` }));

export const EMPTY_LINE: LineForm = { description: '', quantity: '1', unit: '', unitPrice: '' };
export const MAXIMUM_LINES = 50;

export const EMPTY_SUPPLIER_FORM: SupplierForm = { name: '', category: '', contactName: '', email: '', phone: '', address: '', paymentTerms: '', rating: '', notes: '' };

export const PROCUREMENT_TABS: Array<{ key: ProcurementTab; label: string }> = [
  { key: 'requests', label: 'Requests' },
  { key: 'approvals', label: 'To approve' },
  { key: 'orders', label: 'Orders' },
  { key: 'suppliers', label: 'Suppliers' },
  { key: 'spend', label: 'Spend' },
];

export const DECISION_COPY: Record<RequestDecisionMode, { title: string; label: string; button: string; tone: 'primary' | 'danger'; required: boolean; done: string }> = {
  approve: { title: 'Approve this request', label: 'Comment (optional)', button: 'Approve', tone: 'primary', required: false, done: 'Request approved.' },
  reject: { title: 'Do not approve this request', label: 'Why is it not being approved?', button: 'Do not approve', tone: 'danger', required: true, done: 'Request not approved.' },
  cancel: { title: 'Cancel this request', label: 'Why is it being cancelled?', button: 'Cancel the request', tone: 'danger', required: true, done: 'Request cancelled.' },
};
