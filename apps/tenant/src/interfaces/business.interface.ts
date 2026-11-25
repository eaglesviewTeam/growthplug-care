export type BusinessTab = 'overview' | 'budgets' | 'contracts' | 'licences' | 'it';

export type BudgetForm = {
  careHomeId: string;
  financialYear: string;
  month: string;
  category: string;
  budgetAmount: string;
  actualAmount: string;
  notes: string;
};

export type ContractForm = {
  title: string;
  careHomeId: string;
  supplierId: string;
  counterparty: string;
  startDate: string;
  endDate: string;
  renewalDate: string;
  value: string;
  noticeDays: string;
  ownerId: string;
  notes: string;
};

export type LicenceForm = {
  name: string;
  vendor: string;
  careHomeId: string;
  seats: string;
  seatsUsed: string;
  annualCost: string;
  renewalDate: string;
  ownerId: string;
  notes: string;
};
