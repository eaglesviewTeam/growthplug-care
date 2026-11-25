import type { ContinuityDueState } from '@growthplug-care/shared-types';
import { DAY_MS } from '../constants/continuity.constants';

const startOfDay = (date: Date) => new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));

/** A date is overdue only once its whole day has passed; it is due soon from `soonDays` ahead. */
export function dueState(date: Date | null | undefined, now: Date, soonDays: number): Exclude<ContinuityDueState, 'NEVER'> {
  if (!date) return 'NOT_SET';
  const today = startOfDay(now).getTime();
  const due = startOfDay(date).getTime();
  if (due < today) return 'OVERDUE';
  if (due - today <= soonDays * DAY_MS) return 'DUE_SOON';
  return 'ON_TRACK';
}

/** An active plan that was never tested is NEVER, whatever its next test date says. */
export function testState(lastTestedAt: Date | null | undefined, nextTestDue: Date | null | undefined, now: Date, soonDays: number): ContinuityDueState {
  if (!lastTestedAt) return 'NEVER';
  return dueState(nextTestDue, now, soonDays);
}

export function addDays(date: Date, days: number): Date {
  return new Date(date.getTime() + days * DAY_MS);
}
