import { ROTA_SHIFT_TYPE_LABELS, periodsOverlap, type RotaFlag, type RotaShiftType } from '@growthplug-care/shared-types';
import type { FlagAbsence, FlagInput, FlagShift } from '../interfaces/rota-flags.interface';

const HOUR = 3_600_000;

export function workedHours(shift: { startAt: Date; endAt: Date; breakMinutes: number }): number {
  return Math.max(0, (shift.endAt.getTime() - shift.startAt.getTime()) / HOUR - shift.breakMinutes / 60);
}

/** The Monday of the week a date falls in. */
export function weekStart(date: string): string {
  const at = new Date(`${date}T00:00:00Z`);
  at.setUTCDate(at.getUTCDate() - ((at.getUTCDay() + 6) % 7));
  return at.toISOString().slice(0, 10);
}

export function absentOn(absences: FlagAbsence[], userId: string, date: string): boolean {
  return absences.some((absence) => absence.userId === userId && absence.startsOn <= date && absence.endsOn >= date);
}

/** Everything about a schedule that a manager should look at. These are prompts for judgement, not rules. */
export function rotaFlags(input: FlagInput): RotaFlag[] {
  const inRange = new Set(input.dates);
  const name = (userId: string) => input.names.get(userId) ?? 'Unknown';
  const label = (shift: FlagShift) => `${ROTA_SHIFT_TYPE_LABELS[shift.shiftType as RotaShiftType] ?? shift.shiftType} ${shift.startTime}–${shift.endTime}`;
  const flags: RotaFlag[] = [];
  const add = (flag: RotaFlag) => flags.push(flag);

  for (const shift of input.shifts.filter((row) => inRange.has(row.date))) {
    if (!shift.userId) {
      add({ kind: 'UNFILLED', date: shift.date, shiftId: shift.id, userName: null, detail: label(shift) });
      continue;
    }
    const userName = name(shift.userId);
    if (absentOn(input.absences, shift.userId, shift.date)) add({ kind: 'ON_LEAVE', date: shift.date, shiftId: shift.id, userName, detail: `${label(shift)} needs cover.` });
    const missing = shift.requiredSkills.filter((skill) => !input.holds(shift.userId as string, skill, shift.date));
    if (missing.length) add({ kind: 'MISSING_SKILL', date: shift.date, shiftId: shift.id, userName, detail: `No current record of ${missing.join(', ')}.` });
  }

  for (const requirement of input.requirements) {
    for (const date of input.dates) {
      const present = input.shifts.filter((shift) => shift.date === date && shift.shiftType === requirement.shiftType && shift.userId && (!requirement.departmentId || shift.departmentId === requirement.departmentId) && !absentOn(input.absences, shift.userId, date));
      const people = [...new Set(present.map((shift) => shift.userId as string))];
      const where = `${ROTA_SHIFT_TYPE_LABELS[requirement.shiftType as RotaShiftType] ?? requirement.shiftType}${requirement.departmentName ? `, ${requirement.departmentName}` : ''}`;
      if (people.length < requirement.minimumStaff) add({ kind: 'UNDERSTAFFED', date, shiftId: null, userName: null, detail: `${where}: ${people.length} of ${requirement.minimumStaff}.` });
      const absentSkills = requirement.requiredSkills.filter((skill) => !people.some((userId) => input.holds(userId, skill, date)));
      if (absentSkills.length) add({ kind: 'MISSING_SKILL', date, shiftId: null, userName: null, detail: `${where}: nobody rostered with ${absentSkills.join(', ')}.` });
    }
  }

  const byPerson = new Map<string, FlagShift[]>();
  for (const shift of input.shifts) if (shift.userId) byPerson.set(shift.userId, [...(byPerson.get(shift.userId) ?? []), shift]);
  const weeks = new Set(input.dates.map(weekStart));
  for (const [userId, mine] of byPerson) {
    mine.sort((a, b) => a.startAt.getTime() - b.startAt.getTime());
    mine.forEach((shift, index) => {
      const previous = mine[index - 1];
      if (!previous || !inRange.has(shift.date)) return;
      if (periodsOverlap(previous, shift)) add({ kind: 'CONFLICT', date: shift.date, shiftId: shift.id, userName: name(userId), detail: `${label(previous)} and ${label(shift)} overlap.` });
      else if ((shift.startAt.getTime() - previous.endAt.getTime()) / HOUR < input.minimumRestHours) add({ kind: 'SHORT_REST', date: shift.date, shiftId: shift.id, userName: name(userId), detail: `Less than ${input.minimumRestHours} hours since the shift before.` });
    });
    for (const week of weeks) {
      const hours = mine.filter((shift) => weekStart(shift.date) === week).reduce((total, shift) => total + workedHours(shift), 0);
      if (hours > input.maximumWeeklyHours) add({ kind: 'HOURS_LIMIT', date: week, shiftId: null, userName: name(userId), detail: `${Math.round(hours * 10) / 10} hours in the week; the limit is ${input.maximumWeeklyHours}.` });
    }
  }
  return flags.sort((a, b) => a.date.localeCompare(b.date) || a.kind.localeCompare(b.kind));
}
