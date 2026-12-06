import type { CareActivityOutcome, CareActivityState } from './care-daily.types';

export const CARE_TIME_ZONE = 'Europe/London';

export interface CareClock {
  date: string;
  time: string;
  weekday: number;
}

/** The date, 24-hour time and weekday as the care home sees them. */
export function careClock(now: Date, timeZone: string = CARE_TIME_ZONE): CareClock {
  const parts = Object.fromEntries(new Intl.DateTimeFormat('en-GB', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(now).map((part) => [part.type, part.value]));
  const date = `${parts['year']}-${parts['month']}-${parts['day']}`;
  return { date, time: `${parts['hour']}:${parts['minute']}`, weekday: new Date(`${date}T00:00:00Z`).getUTCDay() };
}

export function activityState(dueTime: string | null, date: string, outcome: CareActivityOutcome | undefined, clock: CareClock): CareActivityState {
  if (outcome) return outcome;
  if (date < clock.date) return 'OVERDUE';
  return date === clock.date && dueTime && clock.time > dueTime ? 'OVERDUE' : 'DUE';
}
