import { rotaFlags, weekStart, workedHours } from './rota-flags.helper';
import type { FlagShift } from '../interfaces/rota-flags.interface';

const shift = (id: string, userId: string | null, date: string, from: string, to: string, extra: Partial<FlagShift> = {}): FlagShift => ({
  id, userId, date, departmentId: null, shiftType: 'EARLY', startTime: from, endTime: to, startAt: new Date(`${date}T${from}:00Z`), endAt: new Date(`${date}T${to}:00Z`), breakMinutes: 30, requiredSkills: [], ...extra,
});
const base = { dates: ['2026-12-07'], requirements: [], absences: [], names: new Map([['a', 'Ada']]), holds: () => false, maximumWeeklyHours: 48, minimumRestHours: 11 };

describe('rota flags', () => {
  it('works out paid hours and the week', () => {
    expect(workedHours(shift('1', 'a', '2026-12-07', '07:00', '15:00'))).toBe(7.5);
    expect(weekStart('2026-12-13')).toBe('2026-12-07');
  });

  it('flags unfilled shifts, missing skills and absence', () => {
    const flags = rotaFlags({ ...base, absences: [{ userId: 'a', startsOn: '2026-12-01', endsOn: '2026-12-08' }], shifts: [shift('1', null, '2026-12-07', '07:00', '15:00'), shift('2', 'a', '2026-12-07', '07:00', '15:00', { requiredSkills: ['Medication'] })] });
    expect(flags.map((flag) => flag.kind).sort()).toEqual(['MISSING_SKILL', 'ON_LEAVE', 'UNFILLED']);
  });

  it('does not count absent people towards the minimum', () => {
    const requirements = [{ departmentId: null, departmentName: null, shiftType: 'EARLY', minimumStaff: 1, requiredSkills: [] }];
    const shifts = [shift('1', 'a', '2026-12-07', '07:00', '15:00')];
    expect(rotaFlags({ ...base, requirements, shifts })).toEqual([]);
    expect(rotaFlags({ ...base, requirements, shifts, absences: [{ userId: 'a', startsOn: '2026-12-07', endsOn: '2026-12-07' }] }).map((flag) => flag.kind)).toContain('UNDERSTAFFED');
  });

  it('flags short rest, overlaps and the weekly limit', () => {
    const shifts = [shift('1', 'a', '2026-12-07', '07:00', '19:00'), shift('2', 'a', '2026-12-07', '18:00', '22:00'), shift('3', 'a', '2026-12-08', '05:00', '12:00')];
    const kinds = rotaFlags({ ...base, dates: ['2026-12-07', '2026-12-08'], shifts, maximumWeeklyHours: 10 }).map((flag) => flag.kind);
    expect(kinds).toEqual(expect.arrayContaining(['CONFLICT', 'SHORT_REST', 'HOURS_LIMIT']));
  });
});
