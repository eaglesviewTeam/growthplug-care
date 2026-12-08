import type { AttendanceStatus } from '@growthplug-care/shared-types';
import type { AttendanceTimes, BreakTimes, Coordinates, ShiftTimes } from '../interfaces/attendance.interface';

const MINUTE = 60_000;
/** How long after a shift ends before a missing clock-out is chased. */
const CLOCK_OUT_GRACE_MINUTES = 120;
const LONG_SHIFT_MINUTES = 360;
const LONG_BREAK_MARGIN_MINUTES = 15;

const minutesBetween = (from: Date, to: Date) => Math.max(0, Math.round((to.getTime() - from.getTime()) / MINUTE));

export function breakMinutes(breaks: BreakTimes[], until: Date, unpaidOnly = false): number {
  return breaks.filter((entry) => !unpaidOnly || !entry.isPaid).reduce((total, entry) => total + minutesBetween(entry.startAt, entry.endAt ?? until), 0);
}

/** Actual working time = clock-out − clock-in − unpaid breaks. */
export function workedMinutes(record: AttendanceTimes): number | null {
  if (!record.clockInAt || !record.clockOutAt) return null;
  return Math.max(0, minutesBetween(record.clockInAt, record.clockOutAt) - breakMinutes(record.breaks, record.clockOutAt, true));
}

export function scheduledMinutes(shift: ShiftTimes, paidBreaks: boolean): number {
  return Math.max(0, minutesBetween(shift.startAt, shift.endAt) - (paidBreaks ? 0 : shift.breakMinutes));
}

export function lateMinutes(shift: ShiftTimes, clockInAt: Date | null | undefined, graceMinutes: number): number {
  if (!clockInAt) return 0;
  const late = minutesBetween(shift.startAt, clockInAt);
  return late > graceMinutes ? late : 0;
}

export function attendanceStatus(shift: ShiftTimes, record: AttendanceTimes | null, now: Date, graceMinutes: number, onLeave = false): AttendanceStatus {
  if (record?.isAbsent) return 'ABSENT';
  if (record?.needsCheck) return 'AWAITING_VERIFICATION';
  if (record?.clockInAt && record.clockOutAt) return minutesBetween(record.clockOutAt, shift.endAt) > graceMinutes ? 'EARLY_DEPARTURE' : 'COMPLETED';
  if (record?.clockInAt) {
    if (now.getTime() > shift.endAt.getTime() + CLOCK_OUT_GRACE_MINUTES * MINUTE) return 'MISSED_CLOCK_OUT';
    if (record.breaks.some((entry) => !entry.endAt)) return 'ON_BREAK';
    return lateMinutes(shift, record.clockInAt, graceMinutes) ? 'LATE' : 'ON_DUTY';
  }
  if (onLeave) return 'ABSENT';
  if (now < shift.startAt) return 'SCHEDULED';
  return now.getTime() < shift.startAt.getTime() + graceMinutes * MINUTE ? 'NOT_STARTED' : 'MISSED_CLOCK_IN';
}

export function attendanceConcerns(shift: ShiftTimes, record: AttendanceTimes | null): string[] {
  if (!record?.clockInAt || !record.clockOutAt) return [];
  const concerns: string[] = [];
  const taken = breakMinutes(record.breaks, record.clockOutAt);
  if (!record.breaks.length && minutesBetween(record.clockInAt, record.clockOutAt) >= LONG_SHIFT_MINUTES) concerns.push('No break recorded.');
  if (record.breaks.length && taken > shift.breakMinutes + LONG_BREAK_MARGIN_MINUTES) concerns.push('Breaks were longer than planned.');
  return concerns;
}

/** Metres between two points on the earth. */
export function distanceMetres(first: Coordinates, second: Coordinates): number {
  const radians = (degrees: number) => (degrees * Math.PI) / 180;
  const half = (value: number) => Math.sin(radians(value) / 2) ** 2;
  const a = half(second.latitude - first.latitude) + Math.cos(radians(first.latitude)) * Math.cos(radians(second.latitude)) * half(second.longitude - first.longitude);
  return 2 * 6_371_000 * Math.asin(Math.sqrt(a));
}
