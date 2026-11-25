import type { DatedItemState, StaffReviewKind } from '@growthplug-care/shared-types';
import { APPRAISAL_INTERVAL_MONTHS, REVIEW_DUE_SOON_DAYS, SUPERVISION_INTERVAL_MONTHS, WORKFORCE_REFERENCE_DAY_MS } from '../constants/workforce.constants';

/** Adds whole months, stopping at the end of a shorter month (31 January plus one month is 28 February). */
export function addMonths(date: Date, months: number): Date {
  const result = new Date(date);
  const day = result.getUTCDate();
  result.setUTCDate(1);
  result.setUTCMonth(result.getUTCMonth() + months);
  const lastDay = new Date(Date.UTC(result.getUTCFullYear(), result.getUTCMonth() + 1, 0)).getUTCDate();
  result.setUTCDate(Math.min(day, lastDay));
  return result;
}

/** The date to suggest for the next supervision or appraisal. It is only a suggestion; the person recording it can change it. */
export function suggestNextDue(type: StaffReviewKind, occurredAt: Date): Date {
  return addMonths(occurredAt, type === 'SUPERVISION' ? SUPERVISION_INTERVAL_MONTHS : APPRAISAL_INTERVAL_MONTHS);
}

/** When the next review is due, from the latest one recorded. Null when none has been recorded. */
export function nextReviewDue(latest: { type: StaffReviewKind; occurredAt: Date; nextDueAt: Date | null } | undefined): Date | null {
  if (!latest) return null;
  return latest.nextDueAt ?? suggestNextDue(latest.type, latest.occurredAt);
}

export function datedItemState(due: Date | null, today: Date, soonDays: number): DatedItemState {
  if (!due) return 'OK';
  const remaining = due.getTime() - today.getTime();
  if (remaining < 0) return 'OVERDUE';
  return remaining <= soonDays * WORKFORCE_REFERENCE_DAY_MS ? 'DUE_SOON' : 'OK';
}

export function reviewState(latest: { type: StaffReviewKind; occurredAt: Date; nextDueAt: Date | null } | undefined, today: Date): DatedItemState {
  if (!latest) return 'NOT_RECORDED';
  return datedItemState(nextReviewDue(latest), today, REVIEW_DUE_SOON_DAYS);
}
