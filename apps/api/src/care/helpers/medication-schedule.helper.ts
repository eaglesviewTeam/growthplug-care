import { REPEATED_REFUSAL_LIMIT } from '@growthplug-care/shared-types';
import type { DoseOutcome, DoseStatus } from '@growthplug-care/shared-types';
import type { DoseWindow, PrnCheckInput } from '../interfaces/medication-administration.interface';

const MINUTE = 60_000;

/** How far a time zone is ahead of UTC at a given moment, in minutes. */
function offsetMinutes(instant: Date, timeZone: string): number {
  const parts = new Intl.DateTimeFormat('en-GB', { timeZone, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit' }).formatToParts(instant);
  const value = (type: string) => Number(parts.find((part) => part.type === type)?.value);
  const asUtc = Date.UTC(value('year'), value('month') - 1, value('day'), value('hour'), value('minute'), value('second'));
  return Math.round((asUtc - instant.getTime()) / MINUTE);
}

/** The moment a local clock time (like 08:00 on 2026-12-13) happens in the home's time zone. */
export function localTimeToUtc(day: string, time: string, timeZone: string): Date {
  const [year, month, date] = day.split('-').map(Number);
  const [hour, minute] = time.split(':').map(Number);
  const guess = new Date(Date.UTC(year, month - 1, date, hour, minute));
  // Two passes settle the offset when the clocks change within the day.
  const first = new Date(guess.getTime() - offsetMinutes(guess, timeZone) * MINUTE);
  return new Date(guess.getTime() - offsetMinutes(first, timeZone) * MINUTE);
}

/** The calendar day (YYYY-MM-DD) an instant falls on in the home's time zone. */
export function localDay(instant: Date, timeZone: string): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit' }).format(instant);
}

export function isValidTime(value: string): boolean {
  return /^([01]\d|2[0-3]):[0-5]\d$/.test(value);
}

/** The due moments of one scheduled medicine on one day. Nothing before it starts or after it ends. */
export function dueSlots(times: string[], day: string, timeZone: string, startsOn: string | null, endsOn: string | null): Date[] {
  if ((startsOn && day < startsOn) || (endsOn && day > endsOn)) return [];
  return [...new Set(times)].sort().map((time) => localTimeToUtc(day, time, timeZone));
}

/** Where a dose stands: what was done, or else what the clock says. */
export function doseStatus(dueAt: Date, now: Date, window: DoseWindow, outcome: DoseOutcome | null): DoseStatus {
  if (outcome) return outcome;
  const gap = (now.getTime() - dueAt.getTime()) / MINUTE;
  if (gap < -window.beforeMinutes) return 'UPCOMING';
  if (gap <= window.afterMinutes) return 'DUE';
  return gap <= window.missedAfterMinutes ? 'LATE' : 'MISSED';
}

/** True when a dose is recorded outside the time allowed for it. */
export function isOutsideWindow(dueAt: Date, recordedAt: Date, window: DoseWindow): boolean {
  const gap = (recordedAt.getTime() - dueAt.getTime()) / MINUTE;
  return gap > window.afterMinutes || gap < -window.beforeMinutes;
}

/** True when it is too early to give the dose at all. */
export function isTooEarly(dueAt: Date, now: Date, window: DoseWindow): boolean {
  return (dueAt.getTime() - now.getTime()) / MINUTE > window.beforeMinutes;
}

/** Warnings before an as-needed dose, from the doses already given. The carer may still go ahead, but must say why. */
export function prnWarnings(input: PrnCheckInput): string[] {
  const warnings: string[] = [];
  const last = [...input.previousGivenAt].sort((a, b) => b.getTime() - a.getTime())[0];
  if (input.minGapMinutes && last) {
    const since = Math.floor((input.now.getTime() - last.getTime()) / MINUTE);
    if (since < input.minGapMinutes) warnings.push(`The last dose was ${since} minutes ago. The minimum gap is ${input.minGapMinutes} minutes.`);
  }
  if (input.maxPerDay && input.previousGivenAt.length >= input.maxPerDay) warnings.push(`${input.previousGivenAt.length} doses have already been given today. The most allowed is ${input.maxPerDay}.`);
  return warnings;
}

/** True when the newest outcomes, newest first, are all refusals and there are enough of them. */
export function hasRepeatedRefusals(newestFirst: DoseOutcome[]): boolean {
  return newestFirst.length >= REPEATED_REFUSAL_LIMIT && newestFirst.slice(0, REPEATED_REFUSAL_LIMIT).every((outcome) => outcome === 'REFUSED');
}
