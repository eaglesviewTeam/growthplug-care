export type ProcurementTab = 'requests' | 'approvals' | 'orders' | 'suppliers' | 'spend';

/** One item on a request or order while it is being typed. Numbers stay as text until the form is saved. */
export type LineForm = {
  description: string;
  quantity: string;
  unit: string;
  unitPrice: string;
};

export type RequestForm = {
  careHomeId: string;
  title: string;
  justification: string;
  budgetCategory: string;
  neededBy: string;
};

export type RequestDecisionMode = 'approve' | 'reject' | 'cancel';
export type OrderDialogMode = 'send' | 'cancel';

/** What was counted for one line of a delivery. */
export interface ReceiptLineForm {
  quantity: string;
  issue: string;
  hasProblem: boolean;
}

export type SupplierForm = {
  name: string;
  category: string;
  contactName: string;
  email: string;
  phone: string;
  address: string;
  paymentTerms: string;
  rating: string;
  notes: string;
};
