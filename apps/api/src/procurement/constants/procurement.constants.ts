export const PURCHASE_REQUEST_ENTITY = 'PurchaseRequest';
export const PURCHASE_ORDER_ENTITY = 'PurchaseOrder';
export const SUPPLIER_ENTITY = 'Supplier';

export const PURCHASE_REQUEST_PREFIX = 'PR';
export const PURCHASE_ORDER_PREFIX = 'PO';

/** An order may cost this much more than the approved request, for price changes and delivery charges. */
export const ORDER_TOLERANCE_PERCENT = 10;

/** Days after sending when delivery is expected, if nobody says otherwise. */
export const DEFAULT_DELIVERY_DAYS = 7;
export const DELIVERY_DUE_SOON_DAYS = 2;

/** An approver is reminded once a request has waited this long. */
export const APPROVAL_REMINDER_AFTER_DAYS = 3;
export const APPROVAL_TASK_DUE_DAYS = 3;

export const OPEN_ORDER_STATUSES = ['DRAFT', 'SENT', 'PARTIALLY_RECEIVED'] as const;
export const AWAITING_DELIVERY_STATUSES = ['SENT', 'PARTIALLY_RECEIVED'] as const;

export const MAXIMUM_LINES = 50;
export const MAXIMUM_EXPORT_MONTHS = 36;

export const UNCATEGORISED = 'Uncategorised';
