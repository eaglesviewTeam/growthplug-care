import type { ContractMilestone } from '@growthplug-care/shared-types';
import { CONTRACT_EXPIRING_DAYS, CONTRACT_NOTICE_MILESTONE_DAYS } from '../constants/business.constants';
import type { ContractAssessment, ContractDates } from '../interfaces/business.interface';

const DAY = 86_400_000;
const startOfUtcDay = (date: Date) => Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate());

/** Whole days from one date to another, ignoring the time of day. */
export function daysBetween(from: Date, to: Date): number {
  return Math.round((startOfUtcDay(to) - startOfUtcDay(from)) / DAY);
}

/** The date the current term runs to: the renewal date for a contract that rolls over, otherwise its end date. */
export function termEnd(contract: Pick<ContractDates, 'endDate' | 'renewalDate' | 'autoRenews'>): Date | null {
  if (contract.autoRenews && contract.renewalDate) return contract.renewalDate;
  return contract.endDate ?? contract.renewalDate;
}

/** The last day to give notice, counted back from the end of the term. */
export function noticeByDate(contract: Pick<ContractDates, 'endDate' | 'renewalDate' | 'autoRenews' | 'noticeDays'>): Date | null {
  const end = termEnd(contract);
  if (!end) return null;
  return new Date(startOfUtcDay(end) - contract.noticeDays * DAY);
}

/**
 * Status from dates alone. A terminated contract stays terminated. One with no end is active. One that rolls
 * over automatically stays active past its renewal date: the owner is expected to record the next term.
 */
export function assessContract(contract: ContractDates, today: Date): ContractAssessment {
  const end = termEnd(contract);
  const notice = noticeByDate(contract);
  const daysToNoticeBy = notice ? daysBetween(today, notice) : null;
  if (contract.status === 'TERMINATED') return { status: 'TERMINATED', termEnd: end, noticeByDate: notice, daysToNoticeBy, milestone: null };
  if (!end) return { status: 'ACTIVE', termEnd: null, noticeByDate: null, daysToNoticeBy: null, milestone: null };
  const daysToEnd = daysBetween(today, end);
  if (daysToEnd < 0) {
    return contract.autoRenews
      ? { status: 'ACTIVE', termEnd: end, noticeByDate: notice, daysToNoticeBy, milestone: null }
      : { status: 'EXPIRED', termEnd: end, noticeByDate: notice, daysToNoticeBy, milestone: 'EXPIRED' };
  }
  const status = daysToEnd <= CONTRACT_EXPIRING_DAYS ? 'EXPIRING' : 'ACTIVE';
  return { status, termEnd: end, noticeByDate: notice, daysToNoticeBy, milestone: milestoneFor(daysToNoticeBy) };
}

/** The most urgent notice milestone reached, counted back from the notice-by date. */
export function milestoneFor(daysToNoticeBy: number | null): ContractMilestone | null {
  if (daysToNoticeBy === null) return null;
  if (daysToNoticeBy < 0) return 'NOTICE_PASSED';
  if (daysToNoticeBy <= CONTRACT_NOTICE_MILESTONE_DAYS.NOTICE_30) return 'NOTICE_30';
  if (daysToNoticeBy <= CONTRACT_NOTICE_MILESTONE_DAYS.NOTICE_60) return 'NOTICE_60';
  if (daysToNoticeBy <= CONTRACT_NOTICE_MILESTONE_DAYS.NOTICE_90) return 'NOTICE_90';
  return null;
}

/** The milestone that still needs telling to people: the one reached, unless it was already sent. */
export function milestoneToSend(assessment: ContractAssessment, alreadySent: ReadonlySet<string>): ContractMilestone | null {
  const milestone = assessment.milestone;
  if (!milestone || alreadySent.has(milestone)) return null;
  return milestone;
}
