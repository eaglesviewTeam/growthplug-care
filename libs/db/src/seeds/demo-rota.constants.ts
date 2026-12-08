export interface DemoShift {
  person: 'priya' | 'joseph' | null;
  /** Days from today; negative is in the past. */
  day: number;
  template: 'EARLY' | 'LONG_DAY' | 'LATE' | 'NIGHT';
  draft?: boolean;
  worked?: {
    /** Minutes after the planned start and end. */
    lateIn: number;
    overrun: number;
    timesheet: 'OPEN' | 'SUBMITTED' | 'VERIFIED' | 'APPROVED';
    approvedOvertime?: boolean;
    note?: string;
  };
}

export const DEMO_SHIFT_TIMES = {
  EARLY: { startTime: '07:00', endTime: '15:00', breakMinutes: 30 },
  LONG_DAY: { startTime: '07:00', endTime: '19:00', breakMinutes: 60 },
  LATE: { startTime: '14:00', endTime: '22:00', breakMinutes: 30 },
  NIGHT: { startTime: '19:00', endTime: '07:00', breakMinutes: 60 },
};

export const DEMO_SHIFTS: DemoShift[] = [
  { person: 'priya', day: -10, template: 'EARLY', worked: { lateIn: 0, overrun: 5, timesheet: 'APPROVED' } },
  { person: 'priya', day: -9, template: 'EARLY', worked: { lateIn: 2, overrun: 45, timesheet: 'APPROVED', approvedOvertime: true, note: 'Stayed on while a resident waited for the doctor.' } },
  { person: 'priya', day: -8, template: 'EARLY', worked: { lateIn: 0, overrun: 0, timesheet: 'VERIFIED' } },
  { person: 'priya', day: -4, template: 'EARLY', worked: { lateIn: 25, overrun: 60, timesheet: 'SUBMITTED', note: 'Bus was late, so I stayed an hour to finish records.' } },
  { person: 'priya', day: -3, template: 'EARLY', worked: { lateIn: 0, overrun: 0, timesheet: 'OPEN' } },
  { person: 'joseph', day: -5, template: 'LATE', worked: { lateIn: 0, overrun: 10, timesheet: 'SUBMITTED' } },
  { person: 'joseph', day: -2, template: 'LATE' },
  { person: 'priya', day: 0, template: 'LONG_DAY' },
  { person: 'joseph', day: 0, template: 'LATE' },
  { person: 'priya', day: 1, template: 'EARLY' },
  { person: 'joseph', day: 1, template: 'LATE' },
  { person: 'priya', day: 2, template: 'EARLY' },
  { person: null, day: 2, template: 'NIGHT' },
  { person: 'joseph', day: 3, template: 'LATE' },
  { person: 'priya', day: 5, template: 'LATE' },
  { person: null, day: 4, template: 'EARLY', draft: true },
  { person: 'priya', day: 8, template: 'EARLY', draft: true },
];

export const DEMO_STAFFING = [
  { shiftType: 'EARLY', minimumStaff: 2, rationale: 'Two people are needed for hoist transfers in the morning.' },
  { shiftType: 'LATE', minimumStaff: 2, rationale: 'Evening meal support and medication round.' },
  { shiftType: 'NIGHT', minimumStaff: 1, rationale: 'One waking night carer, with the on-call manager.' },
];

export const DEMO_OVERTIME_CATEGORIES = [
  { name: 'Weekday overtime', multiplier: 1.25 },
  { name: 'Weekend or bank holiday', multiplier: 1.5 },
];

export const DEMO_CONTRACTS = [
  { person: 'priya', contractedWeeklyHours: 37.5, hourlyRate: 12.6 },
  { person: 'joseph', contractedWeeklyHours: 30, hourlyRate: 12.25 },
];
