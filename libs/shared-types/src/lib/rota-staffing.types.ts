import type { RotaShiftType, RotaShiftView } from './rota.types';

export const ABSENCE_TYPES = ['ANNUAL', 'SICKNESS', 'MATERNITY', 'PATERNITY', 'COMPASSIONATE', 'STUDY', 'UNPAID', 'OTHER'] as const;
export type AbsenceType = (typeof ABSENCE_TYPES)[number];
export const ABSENCE_TYPE_LABELS: Record<AbsenceType, string> = { ANNUAL: 'Annual leave', SICKNESS: 'Sickness', MATERNITY: 'Maternity leave', PATERNITY: 'Paternity leave', COMPASSIONATE: 'Compassionate leave', STUDY: 'Study leave', UNPAID: 'Unpaid leave', OTHER: 'Other absence' };

export const STAFF_REQUEST_STATUSES = ['PENDING', 'APPROVED', 'REJECTED', 'CANCELLED'] as const;
export type StaffRequestStatus = (typeof STAFF_REQUEST_STATUSES)[number];
export const STAFF_REQUEST_STATUS_LABELS: Record<StaffRequestStatus, string> = { PENDING: 'Waiting', APPROVED: 'Approved', REJECTED: 'Declined', CANCELLED: 'Withdrawn' };

export const SHIFT_REQUEST_KINDS = ['SWAP', 'EXTRA'] as const;
export type ShiftRequestKind = (typeof SHIFT_REQUEST_KINDS)[number];
export const SHIFT_REQUEST_KIND_LABELS: Record<ShiftRequestKind, string> = { SWAP: 'Swap or give up a shift', EXTRA: 'Take an extra shift' };

export interface AbsenceView {
  id: string;
  careHomeId: string;
  userId: string;
  userName: string;
  type: AbsenceType;
  typeLabel: string;
  startsOn: string;
  endsOn: string;
  note: string | null;
  status: StaffRequestStatus;
  decisionNote: string | null;
  /** Shifts the person is on during these dates, which need cover. */
  affectedShifts: number;
}

export interface AvailabilityView {
  userId: string;
  userName: string;
  date: string;
  isAvailable: boolean;
  note: string | null;
}

export interface ShiftRequestView {
  id: string;
  kind: ShiftRequestKind;
  status: StaffRequestStatus;
  requestedById: string;
  requestedByName: string;
  proposedUserId: string | null;
  proposedUserName: string | null;
  note: string | null;
  decisionNote: string | null;
  createdAt: string;
  shift: RotaShiftView;
}

export interface RotaSettingsView {
  maximumWeeklyHours: number;
  minimumRestHours: number;
  lateGraceMinutes: number;
  overtimeThreshold: number;
  paidBreaks: boolean;
  geolocationEnabled: boolean;
  latitude: number | null;
  longitude: number | null;
  geofenceMetres: number;
  otherAbsenceTypes: string[];
}

export const DEFAULT_ROTA_SETTINGS: RotaSettingsView = { maximumWeeklyHours: 48, minimumRestHours: 11, lateGraceMinutes: 10, overtimeThreshold: 15, paidBreaks: false, geolocationEnabled: false, latitude: null, longitude: null, geofenceMetres: 200, otherAbsenceTypes: [] };

export interface ShiftTemplateView {
  id: string;
  name: string;
  shiftType: RotaShiftType;
  startTime: string;
  endTime: string;
  breakMinutes: number;
  requiredSkills: string[];
}

export const STANDARD_SHIFT_TEMPLATES: Omit<ShiftTemplateView, 'id'>[] = [
  { name: 'Early', shiftType: 'EARLY', startTime: '07:00', endTime: '15:00', breakMinutes: 30, requiredSkills: [] },
  { name: 'Long day', shiftType: 'LONG_DAY', startTime: '07:00', endTime: '19:00', breakMinutes: 60, requiredSkills: [] },
  { name: 'Late', shiftType: 'LATE', startTime: '14:00', endTime: '22:00', breakMinutes: 30, requiredSkills: [] },
  { name: 'Night', shiftType: 'NIGHT', startTime: '19:00', endTime: '07:00', breakMinutes: 60, requiredSkills: [] },
];

export interface StaffingRequirementView {
  id: string;
  departmentId: string | null;
  departmentName: string | null;
  shiftType: RotaShiftType;
  minimumStaff: number;
  requiredSkills: string[];
  rationale: string | null;
}

export interface StaffingRequirements {
  /** People living in the home now, to inform the manager's judgement. */
  residents: number;
  requirements: StaffingRequirementView[];
}

export const ROTA_FLAG_KINDS = ['UNFILLED', 'UNDERSTAFFED', 'MISSING_SKILL', 'CONFLICT', 'ON_LEAVE', 'HOURS_LIMIT', 'SHORT_REST'] as const;
export type RotaFlagKind = (typeof ROTA_FLAG_KINDS)[number];
export const ROTA_FLAG_LABELS: Record<RotaFlagKind, string> = { UNFILLED: 'Unfilled shift', UNDERSTAFFED: 'Not enough staff', MISSING_SKILL: 'Missing skill', CONFLICT: 'Overlapping shifts', ON_LEAVE: 'Rostered during absence', HOURS_LIMIT: 'Over the weekly hours limit', SHORT_REST: 'Too little rest' };

export interface RotaFlag {
  kind: RotaFlagKind;
  date: string;
  shiftId: string | null;
  userName: string | null;
  detail: string;
}

export interface CoverCandidate {
  userId: string;
  name: string;
  /** Why they cannot take the shift, or null. */
  blocker: string | null;
  availability: 'AVAILABLE' | 'UNAVAILABLE' | 'NOT_SAID';
  weekHours: number;
  warnings: string[];
}

/** How many people hold one job title, and how many of them are rostered or on duty. */
export interface RotaOverviewRole {
  role: string;
  employees: number;
  rostered: number;
  onDuty: number;
}

/** One shift in the overview, with when its worker checked in and out. */
export interface RotaOverviewShift {
  id: string;
  careHomeName: string;
  shiftDate: string;
  startTime: string;
  endTime: string;
  shiftType: string;
  staffRequired: number;
  staffName: string | null;
  role: string | null;
  clockInAt: string | null;
  clockOutAt: string | null;
}

export interface RotaOverview {
  /** People by job title, so a manager can see how many of each role are on. */
  byRole: RotaOverviewRole[];
  /** The shifts in the range, earliest first, up to a limit. */
  shifts: RotaOverviewShift[];
  from: string;
  to: string;
  employees: number;
  scheduledEmployees: number;
  onDuty: number;
  unfilledShifts: number;
  /** Share of rostered shifts that have someone, as a percentage. */
  coverage: number;
  absences: number;
  lateArrivals: number;
  scheduledHours: number;
  actualHours: number;
  overtimeHours: number;
  pendingTimesheets: number;
}
