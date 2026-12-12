import { ABSENCE_TYPE_LABELS, ATTENDANCE_STATUS_LABELS, TIMESHEET_STATUS_LABELS, ROTA_SHIFT_STATUS_LABELS, ROTA_SHIFT_TYPE_LABELS, STAFF_REQUEST_STATUS_LABELS, type PermissionKey, type RotaShiftType } from '@growthplug-care/shared-types';

export const SHIFT_TYPE_OPTIONS = Object.entries(ROTA_SHIFT_TYPE_LABELS).map(([value, label]) => ({ value, label }));
export const SHIFT_STATUS_OPTIONS = Object.entries(ROTA_SHIFT_STATUS_LABELS).map(([value, label]) => ({ value, label }));
export const SHIFT_STATUS_TONES = {
  DRAFT: { tone: 'a' as const, label: ROTA_SHIFT_STATUS_LABELS.DRAFT },
  PUBLISHED: { tone: 'g' as const, label: ROTA_SHIFT_STATUS_LABELS.PUBLISHED },
  CANCELLED: { tone: 'n' as const, label: ROTA_SHIFT_STATUS_LABELS.CANCELLED },
};
/** Usual times offered when a shift type is chosen. */
export const SHIFT_PRESETS: Partial<Record<RotaShiftType, { startTime: string; endTime: string }>> = {
  EARLY: { startTime: '07:00', endTime: '15:00' },
  LONG_DAY: { startTime: '07:00', endTime: '19:00' },
  LATE: { startTime: '14:00', endTime: '22:00' },
  NIGHT: { startTime: '19:00', endTime: '07:00' },
};
export const ROTA_VIEW_OPTIONS = [{ value: 'day', label: 'Day' }, { value: 'week', label: 'Week' }, { value: 'month', label: 'Month' }];
export const ROTA_PAGES: { label: string; href: string; permission: PermissionKey }[] = [
  { label: 'Overview', href: '/rota/overview/', permission: 'rota:view' },
  { label: 'Staff schedule', href: '/rota/', permission: 'rota:view' },
  { label: 'Gaps and cover', href: '/rota/gaps/', permission: 'rota:view' },
  { label: 'Leave and requests', href: '/rota/requests/', permission: 'rota:view' },
  { label: 'Setup', href: '/rota/setup/', permission: 'rota:configure' },
  { label: 'Attendance', href: '/rota/attendance/', permission: 'timesheet:view' },
  { label: 'Timesheets', href: '/rota/timesheets/', permission: 'timesheet:view' },
  { label: 'Pay setup', href: '/rota/payroll/', permission: 'timesheet:configure' },
  { label: 'My timesheets', href: '/rota/my-timesheets/', permission: 'rota:submit' },
  { label: 'Clock in and out', href: '/rota/clock/', permission: 'rota:submit' },
  { label: 'My schedule', href: '/rota/my-schedule/', permission: 'rota:submit' },
];
export const EMPTY_SHIFT = { careHomeId: '', date: '', repeatUntil: '', weekdays: [] as string[], userIds: [] as string[], userId: '', shiftType: 'EARLY', startTime: '07:00', endTime: '15:00', breakMinutes: '30', requiredSkills: '', residentIds: [] as string[], staffRequired: '1', departmentId: '', notes: '' };
export const ABSENCE_TYPE_OPTIONS = Object.entries(ABSENCE_TYPE_LABELS).map(([value, label]) => ({ value, label }));
export const REQUEST_STATUS_OPTIONS = Object.entries(STAFF_REQUEST_STATUS_LABELS).map(([value, label]) => ({ value, label }));
export const REQUEST_STATUS_TONES = {
  PENDING: { tone: 'a' as const, label: STAFF_REQUEST_STATUS_LABELS.PENDING },
  APPROVED: { tone: 'g' as const, label: STAFF_REQUEST_STATUS_LABELS.APPROVED },
  REJECTED: { tone: 'r' as const, label: STAFF_REQUEST_STATUS_LABELS.REJECTED },
  CANCELLED: { tone: 'n' as const, label: STAFF_REQUEST_STATUS_LABELS.CANCELLED },
};
export const AVAILABILITY_OPTIONS = [{ value: 'yes', label: 'I can work' }, { value: 'no', label: 'I cannot work' }];
export const COVER_AVAILABILITY_LABELS = { AVAILABLE: 'Said they can work', UNAVAILABLE: 'Said they cannot work', NOT_SAID: 'Availability not given' } as const;
export const ROTA_NUMBER_SETTINGS = [
  { key: 'maximumWeeklyHours', label: 'Most hours a person should work in a week' },
  { key: 'minimumRestHours', label: 'Least hours of rest between shifts' },
  { key: 'lateGraceMinutes', label: 'Minutes after the start before someone counts as late' },
  { key: 'overtimeThreshold', label: 'Extra minutes before time counts as possible overtime' },
] as const;
export const EMPTY_TEMPLATE = { name: '', shiftType: 'EARLY', startTime: '07:00', endTime: '15:00', breakMinutes: '30', requiredSkills: '' };
export const EMPTY_REQUIREMENT = { shiftType: 'EARLY', departmentId: '', minimumStaff: '2', requiredSkills: '', rationale: '' };
export const ATTENDANCE_STATUS_TONES = {
  SCHEDULED: { tone: 'n' as const, label: ATTENDANCE_STATUS_LABELS.SCHEDULED },
  NOT_STARTED: { tone: 'n' as const, label: ATTENDANCE_STATUS_LABELS.NOT_STARTED },
  ON_DUTY: { tone: 'g' as const, label: ATTENDANCE_STATUS_LABELS.ON_DUTY },
  ON_BREAK: { tone: 'a' as const, label: ATTENDANCE_STATUS_LABELS.ON_BREAK },
  COMPLETED: { tone: 'g' as const, label: ATTENDANCE_STATUS_LABELS.COMPLETED },
  LATE: { tone: 'a' as const, label: ATTENDANCE_STATUS_LABELS.LATE },
  ABSENT: { tone: 'r' as const, label: ATTENDANCE_STATUS_LABELS.ABSENT },
  EARLY_DEPARTURE: { tone: 'a' as const, label: ATTENDANCE_STATUS_LABELS.EARLY_DEPARTURE },
  MISSED_CLOCK_IN: { tone: 'r' as const, label: ATTENDANCE_STATUS_LABELS.MISSED_CLOCK_IN },
  MISSED_CLOCK_OUT: { tone: 'r' as const, label: ATTENDANCE_STATUS_LABELS.MISSED_CLOCK_OUT },
  AWAITING_VERIFICATION: { tone: 'a' as const, label: ATTENDANCE_STATUS_LABELS.AWAITING_VERIFICATION },
};
/** Screens narrower than this are treated as a phone when clocking. */
export const PHONE_MEDIA_QUERY = '(max-width: 768px)';
export const LOCATION_TIMEOUT_MS = 10_000;
export const TIMESHEET_STATUS_OPTIONS = Object.entries(TIMESHEET_STATUS_LABELS).map(([value, label]) => ({ value, label }));
export const TIMESHEET_STATUS_TONES = {
  OPEN: { tone: 'n' as const, label: TIMESHEET_STATUS_LABELS.OPEN },
  SUBMITTED: { tone: 'a' as const, label: TIMESHEET_STATUS_LABELS.SUBMITTED },
  VERIFIED: { tone: 'a' as const, label: TIMESHEET_STATUS_LABELS.VERIFIED },
  APPROVED: { tone: 'g' as const, label: TIMESHEET_STATUS_LABELS.APPROVED },
  REJECTED: { tone: 'r' as const, label: TIMESHEET_STATUS_LABELS.REJECTED },
};
export const ROTA_OVERVIEW_TILES = [
  { key: 'employees', label: 'Employees' },
  { key: 'scheduledEmployees', label: 'Employees rostered' },
  { key: 'onDuty', label: 'On duty now' },
  { key: 'unfilledShifts', label: 'Unfilled shifts' },
  { key: 'coverage', label: 'Shifts filled (%)' },
  { key: 'absences', label: 'People absent' },
  { key: 'lateArrivals', label: 'Late arrivals' },
  { key: 'scheduledHours', label: 'Scheduled hours' },
  { key: 'actualHours', label: 'Actual hours' },
  { key: 'overtimeHours', label: 'Approved overtime hours' },
  { key: 'pendingTimesheets', label: 'Timesheets waiting' },
] as const;

/** What the shift overview is for, shown at the top of the page. */
export const SHIFT_OVERVIEW_PURPOSE = 'See at a glance who is working, who is on duty now and when they checked in, and which shifts still have nobody. Choose a care home at the top to look at one home; otherwise every home you can see is included.';

export const SHIFT_OVERVIEW_PERIODS = [
  { value: 'day', label: 'Day' },
  { value: 'week', label: 'Week' },
  { value: 'month', label: 'Month' },
] as const;

/** The parts of schedule setup, shown as tabs so each is one click away. */
export const SCHEDULE_SETUP_TABS = [
  { value: 'staffing', label: 'Minimum staffing' },
  { value: 'templates', label: 'Shift templates' },
  { value: 'rules', label: 'Working time and clocking' },
  { value: 'planning', label: 'Resource planning' },
] as const;

/** How many days ahead the resource planning forecast looks. */
export const RESOURCE_PLANNING_DAYS = 14;
