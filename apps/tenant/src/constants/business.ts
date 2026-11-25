import { BUDGET_CATEGORIES, CONTRACT_STATUSES, LICENCE_STATUSES } from '@growthplug-care/shared-types';
import type { BudgetForm, BusinessTab, ContractForm, LicenceForm } from '../interfaces/business.interface';

type Tone = 'g' | 'a' | 'r' | 'b' | 'n';

/** Words as well as colour, so the state is clear without seeing the colour. */
export const BUDGET_STATUS_TONES: Record<string, { tone: Tone; label: string }> = {
  ON_TRACK: { tone: 'g', label: 'On track' },
  WATCH: { tone: 'a', label: 'Nearly used up' },
  OVER: { tone: 'r', label: 'Over budget' },
};

export const CONTRACT_STATUS_TONES: Record<string, { tone: Tone; label: string }> = {
  ACTIVE: { tone: 'g', label: 'Active' },
  EXPIRING: { tone: 'a', label: 'Ending soon' },
  EXPIRED: { tone: 'r', label: 'Expired' },
  TERMINATED: { tone: 'n', label: 'Ended' },
};

export const CONTRACT_MILESTONE_LABELS: Record<string, string> = {
  NOTICE_90: 'Notice due within 90 days',
  NOTICE_60: 'Notice due within 60 days',
  NOTICE_30: 'Notice due within 30 days',
  NOTICE_PASSED: 'The notice date has passed',
  EXPIRED: 'The contract has expired',
};

export const LICENCE_STATE_TONES: Record<string, { tone: Tone; label: string }> = {
  OK: { tone: 'g', label: 'In date' },
  RENEWING: { tone: 'a', label: 'Renewing soon' },
  OVERDUE: { tone: 'r', label: 'Past renewal date' },
};

export const LICENCE_STATUS_TONES: Record<string, { tone: Tone; label: string }> = {
  ACTIVE: { tone: 'g', label: 'Active' },
  EXPIRED: { tone: 'r', label: 'Expired' },
  CANCELLED: { tone: 'n', label: 'Cancelled' },
};

export const WARRANTY_TONES: Record<string, { tone: Tone; label: string }> = {
  IN_WARRANTY: { tone: 'g', label: 'In warranty' },
  EXPIRING: { tone: 'a', label: 'Warranty ending' },
  EXPIRED: { tone: 'r', label: 'Out of warranty' },
  UNKNOWN: { tone: 'n', label: 'Not recorded' },
};

export const CONTRACT_STATUS_OPTIONS = CONTRACT_STATUSES.map((value) => ({ value, label: CONTRACT_STATUS_TONES[value].label }));
export const LICENCE_STATUS_OPTIONS = LICENCE_STATUSES.map((value) => ({ value, label: LICENCE_STATUS_TONES[value].label }));
export const BUDGET_CATEGORY_OPTIONS = BUDGET_CATEGORIES.map((value) => ({ value, label: value }));
export const WARRANTY_FILTER_OPTIONS = [
  { value: 'EXPIRING', label: 'Warranty ending soon' },
  { value: 'EXPIRED', label: 'Out of warranty' },
];

/** Calendar months, shown by name. */
export const MONTH_OPTIONS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'].map((label, index) => ({ value: String(index + 1), label }));

export const WHOLE_ORGANISATION = 'organisation';

export const BUSINESS_TABS: Array<{ key: BusinessTab; label: string }> = [
  { key: 'overview', label: 'Finance overview' },
  { key: 'budgets', label: 'Budgets' },
  { key: 'contracts', label: 'Contracts' },
  { key: 'licences', label: 'Licences' },
  { key: 'it', label: 'IT equipment' },
];

export const EMPTY_BUDGET_FORM: BudgetForm = { careHomeId: '', financialYear: '', month: '', category: '', budgetAmount: '', actualAmount: '', notes: '' };
export const EMPTY_CONTRACT_FORM: ContractForm = { title: '', careHomeId: '', supplierId: '', counterparty: '', startDate: '', endDate: '', renewalDate: '', value: '', noticeDays: '30', ownerId: '', notes: '' };
export const EMPTY_LICENCE_FORM: LicenceForm = { name: '', vendor: '', careHomeId: '', seats: '1', seatsUsed: '0', annualCost: '', renewalDate: '', ownerId: '', notes: '' };
