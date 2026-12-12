import type { StaffRequestStatus } from './rota-staffing.types';
import type { RotaShiftView } from './rota.types';

export const ATTENDANCE_STATUSES = ['SCHEDULED', 'NOT_STARTED', 'ON_DUTY', 'ON_BREAK', 'COMPLETED', 'LATE', 'ABSENT', 'EARLY_DEPARTURE', 'MISSED_CLOCK_IN', 'MISSED_CLOCK_OUT', 'AWAITING_VERIFICATION'] as const;
export type AttendanceStatus = (typeof ATTENDANCE_STATUSES)[number];
export const ATTENDANCE_STATUS_LABELS: Record<AttendanceStatus, string> = {
  SCHEDULED: 'Scheduled', NOT_STARTED: 'Not started', ON_DUTY: 'On duty', ON_BREAK: 'On break', COMPLETED: 'Completed', LATE: 'Late', ABSENT: 'Absent',
  EARLY_DEPARTURE: 'Left early', MISSED_CLOCK_IN: 'Missed clock-in', MISSED_CLOCK_OUT: 'Missed clock-out', AWAITING_VERIFICATION: 'Waiting to be checked',
};

export const CLOCKING_METHODS = ['WEB', 'MOBILE', 'MANAGER', 'MANUAL'] as const;
export type ClockingMethod = (typeof CLOCKING_METHODS)[number];
export const CLOCKING_METHOD_LABELS: Record<ClockingMethod, string> = { WEB: 'Web', MOBILE: 'Phone', MANAGER: 'By a manager', MANUAL: 'Manual entry' };

/** How long before a shift starts someone may clock in for it. */
export const CLOCK_IN_EARLY_MINUTES = 60;

export interface AttendanceBreakView {
  startAt: string;
  endAt: string | null;
  isPaid: boolean;
}

export interface AttendanceView {
  shift: RotaShiftView;
  status: AttendanceStatus;
  clockInAt: string | null;
  clockInMethod: ClockingMethod | null;
  clockOutAt: string | null;
  clockOutMethod: ClockingMethod | null;
  locationVerified: boolean | null;
  breaks: AttendanceBreakView[];
  breakMinutes: number;
  /** Time worked once clocked out, less unpaid breaks. */
  workedMinutes: number | null;
  lateMinutes: number;
  /** Things worth a manager's look, such as a missing break. */
  concerns: string[];
  /** Photos taken when clocking in or out. */
  photoCount: number;
}

export interface ClockState {
  /** The shift the person can act on now, if any. */
  current: AttendanceView | null;
  checksLocation: boolean;
}

export interface AttendanceCorrectionView {
  id: string;
  userId: string;
  userName: string;
  requestedById: string;
  requestedByName: string;
  shift: RotaShiftView;
  clockInAt: string;
  clockOutAt: string;
  breakMinutes: number;
  reason: string;
  status: StaffRequestStatus;
  decisionNote: string | null;
}
