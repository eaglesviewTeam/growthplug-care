export const CONTRACT_STATUSES = ['ACTIVE', 'EXPIRING', 'EXPIRED', 'TERMINATED'] as const;
export type ContractStatus = (typeof CONTRACT_STATUSES)[number];

export const LICENCE_STATUSES = ['ACTIVE', 'EXPIRED', 'CANCELLED'] as const;
export type LicenceStatus = (typeof LICENCE_STATUSES)[number];

/** On track below 90% of the budget, a watch from 90%, over once the budget is passed. */
export const BUDGET_STATUSES = ['ON_TRACK', 'WATCH', 'OVER'] as const;
export type BudgetStatus = (typeof BUDGET_STATUSES)[number];

/** The milestone a contract has reached, counted back from the date notice must be given. */
export const CONTRACT_MILESTONES = ['NOTICE_90', 'NOTICE_60', 'NOTICE_30', 'NOTICE_PASSED', 'EXPIRED'] as const;
export type ContractMilestone = (typeof CONTRACT_MILESTONES)[number];

export const LICENCE_RENEWAL_STATES = ['OK', 'RENEWING', 'OVERDUE'] as const;
export type LicenceRenewalState = (typeof LICENCE_RENEWAL_STATES)[number];

export const WARRANTY_STATES = ['IN_WARRANTY', 'EXPIRING', 'EXPIRED', 'UNKNOWN'] as const;
export type WarrantyState = (typeof WARRANTY_STATES)[number];

/** The financial year runs April to March and is named for the year it starts in. */
export const FINANCIAL_YEAR_START_MONTH = 4;

export interface BudgetLineView {
  id: string;
  careHomeId: string | null;
  careHomeName: string | null;
  financialYear: number;
  month: number | null;
  category: string;
  budgetAmount: number;
  actualAmount: number;
  variance: number;
  percentUsed: number | null;
  status: BudgetStatus;
  notes: string | null;
}

export interface FinanceFigures {
  budget: number;
  actual: number;
  /** Budget minus actual: negative means overspent. */
  variance: number;
  percentUsed: number | null;
  status: BudgetStatus;
  /** Where year-end spend is heading at the current rate; null outside the current year. */
  forecast: number | null;
  forecastStatus: BudgetStatus | null;
}

export interface FinanceOverview {
  financialYear: number;
  currentFinancialYear: number;
  yearLabel: string;
  scopeLabel: string;
  totals: FinanceFigures;
  byCategory: Array<FinanceFigures & { category: string }>;
  byHome: Array<FinanceFigures & { careHomeId: string | null; careHomeName: string }>;
  /** Value of goods received against purchase orders in the year, for comparison with the entered actuals. */
  receivedSpend: number;
}

export interface ContractView {
  id: string;
  reference: string;
  title: string;
  careHomeId: string | null;
  careHomeName: string | null;
  supplierId: string | null;
  supplierName: string | null;
  counterparty: string | null;
  startDate: string;
  endDate: string | null;
  value: number | null;
  renewalDate: string | null;
  noticeDays: number;
  noticeByDate: string | null;
  daysToNoticeBy: number | null;
  status: ContractStatus;
  milestone: ContractMilestone | null;
  ownerId: string | null;
  ownerName: string | null;
  autoRenews: boolean;
  notes: string | null;
  canEdit: boolean;
}

export interface LicenceView {
  id: string;
  name: string;
  vendor: string | null;
  careHomeId: string | null;
  careHomeName: string | null;
  seats: number;
  seatsUsed: number;
  utilisationPercent: number;
  annualCost: number | null;
  renewalDate: string | null;
  daysToRenewal: number | null;
  renewalState: LicenceRenewalState;
  status: LicenceStatus;
  ownerId: string | null;
  ownerName: string | null;
  notes: string | null;
  canEdit: boolean;
}

export interface ItAssetView {
  id: string;
  reference: string;
  name: string;
  careHomeId: string | null;
  careHomeName: string | null;
  manufacturer: string | null;
  modelName: string | null;
  serialNumber: string | null;
  status: string;
  warrantyExpiry: string | null;
  warrantyState: WarrantyState;
  nextServiceDue: string | null;
  link: string;
}

export interface BusinessStats {
  contractsExpiring: number;
  licencesRenewing: number;
  overBudgetCategories: number;
  /** Recorded spend so far this financial year. */
  ytdSpend: number;
}

export interface RefreshActualsResult {
  updated: number;
  skipped: number;
}
