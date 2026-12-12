import type { CareFormFrequency, StaffFormState } from '@growthplug-care/shared-types';
import { FORM_INTERVALS } from '../constants/care-form.constants';

const dayOf = (value: Date) => value.toISOString().slice(0, 10);

/** The day a form is next expected: the start date (or today) if never done, otherwise one interval after the last time. */
export function nextDueDay(frequency: CareFormFrequency, lastCompletedAt: Date | null, startsOn: Date | null, today: Date): string | null {
  if (!lastCompletedAt) return startsOn && dayOf(startsOn) > dayOf(today) ? dayOf(startsOn) : dayOf(today);
  const interval = FORM_INTERVALS[frequency];
  if (!interval) return null;
  let next: Date;
  if (interval.months) {
    // Keep to the same day of the month, or the last day if the month is shorter.
    const target = new Date(Date.UTC(lastCompletedAt.getUTCFullYear(), lastCompletedAt.getUTCMonth() + interval.months, 1));
    const lastDay = new Date(Date.UTC(target.getUTCFullYear(), target.getUTCMonth() + 1, 0)).getUTCDate();
    next = new Date(Date.UTC(target.getUTCFullYear(), target.getUTCMonth(), Math.min(lastCompletedAt.getUTCDate(), lastDay)));
  } else {
    next = new Date(Date.UTC(lastCompletedAt.getUTCFullYear(), lastCompletedAt.getUTCMonth(), lastCompletedAt.getUTCDate() + (interval.days ?? 0)));
  }
  return dayOf(next);
}

export function formState(nextDue: string | null, today: Date): StaffFormState {
  if (!nextDue) return 'COMPLETE';
  const now = dayOf(today);
  if (nextDue < now) return 'OVERDUE';
  return nextDue === now ? 'DUE' : 'UPCOMING';
}
