export interface FlagShift {
  id: string;
  userId: string | null;
  departmentId: string | null;
  date: string;
  shiftType: string;
  startTime: string;
  endTime: string;
  startAt: Date;
  endAt: Date;
  breakMinutes: number;
  requiredSkills: string[];
}

export interface FlagRequirement {
  departmentId: string | null;
  departmentName: string | null;
  shiftType: string;
  minimumStaff: number;
  requiredSkills: string[];
}

export interface FlagAbsence {
  userId: string;
  startsOn: string;
  endsOn: string;
}

export interface FlagInput {
  dates: string[];
  /** Every live shift from a week either side of the dates, so weekly totals and rest are right. */
  shifts: FlagShift[];
  requirements: FlagRequirement[];
  absences: FlagAbsence[];
  names: Map<string, string>;
  /** Lower-cased skills each person holds on a date. */
  holds: (userId: string, skill: string, date: string) => boolean;
  maximumWeeklyHours: number;
  minimumRestHours: number;
}
