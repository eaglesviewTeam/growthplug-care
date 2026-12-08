import { CARE_TIME_ZONE, careClock } from './care-daily.helpers';

const DAY = 86_400_000;

/** The instant a wall-clock date and time refer to in the home's time zone. */
export function zonedInstant(date: string, time: string, timeZone: string = CARE_TIME_ZONE): Date {
  const wanted = Date.parse(`${date}T${time}:00Z`);
  const shown = careClock(new Date(wanted), timeZone);
  const offset = Date.parse(`${shown.date}T${shown.time}:00Z`) - wanted;
  return new Date(wanted - offset);
}

/** Start and end of a shift. An end at or before the start means it finishes the next day. */
export function shiftPeriod(date: string, startTime: string, endTime: string): { startAt: Date; endAt: Date } {
  const endDate = endTime <= startTime ? new Date(Date.parse(date) + DAY).toISOString().slice(0, 10) : date;
  return { startAt: zonedInstant(date, startTime), endAt: zonedInstant(endDate, endTime) };
}

export function periodsOverlap(first: { startAt: Date; endAt: Date }, second: { startAt: Date; endAt: Date }): boolean {
  return first.startAt < second.endAt && second.startAt < first.endAt;
}

/** The dates from `from` to `to` inclusive that fall on one of the weekdays (Sunday is 0). */
export function datesBetween(from: string, to: string, weekdays?: number[]): string[] {
  const dates: string[] = [];
  for (let at = Date.parse(from); at <= Date.parse(to); at += DAY) {
    if (!weekdays?.length || weekdays.includes(new Date(at).getUTCDay())) dates.push(new Date(at).toISOString().slice(0, 10));
  }
  return dates;
}

/** Minutes as "7h 30m". */
export function formatMinutes(minutes: number): string {
  const whole = Math.round(Math.abs(minutes));
  return `${minutes < 0 ? '−' : ''}${Math.floor(whole / 60)}h ${String(whole % 60).padStart(2, '0')}m`;
}
