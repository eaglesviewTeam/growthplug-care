import type { ContractMilestone, ContractStatus, LicenceRenewalState } from '@growthplug-care/shared-types';

export interface ContractDates {
  status: string;
  startDate: Date;
  endDate: Date | null;
  renewalDate: Date | null;
  noticeDays: number;
  autoRenews: boolean;
}

export interface ContractAssessment {
  status: ContractStatus;
  termEnd: Date | null;
  noticeByDate: Date | null;
  daysToNoticeBy: number | null;
  milestone: ContractMilestone | null;
}

export interface LicenceAssessment {
  renewalState: LicenceRenewalState;
  daysToRenewal: number | null;
  /** The milestone to tell people about, if any: 60 or 30 days out, or passed. */
  milestone: 'RENEWAL_60' | 'RENEWAL_30' | 'RENEWAL_PASSED' | null;
}

export interface FinanceLine {
  careHomeId: string | null;
  category: string;
  budgetPence: number;
  actualPence: number;
}
