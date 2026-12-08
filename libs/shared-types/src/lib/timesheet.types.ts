export const TIMESHEET_STATUSES = ['OPEN', 'SUBMITTED', 'VERIFIED', 'APPROVED', 'REJECTED'] as const;
export type TimesheetStatus = (typeof TIMESHEET_STATUSES)[number];
export const TIMESHEET_STATUS_LABELS: Record<TimesheetStatus, string> = { OPEN: 'To review', SUBMITTED: 'Submitted', VERIFIED: 'Verified', APPROVED: 'Approved', REJECTED: 'Sent back' };

export const OVERTIME_STATUSES = ['NONE', 'PENDING', 'APPROVED', 'REJECTED'] as const;
export type OvertimeStatus = (typeof OVERTIME_STATUSES)[number];
export const OVERTIME_STATUS_LABELS: Record<OvertimeStatus, string> = { NONE: 'None', PENDING: 'To decide', APPROVED: 'Approved', REJECTED: 'Not approved' };

export const TIMESHEET_ACTIONS = ['VERIFY', 'APPROVE', 'REJECT'] as const;
export type TimesheetAction = (typeof TIMESHEET_ACTIONS)[number];

export interface TimesheetView {
  id: string;
  careHomeId: string;
  userId: string;
  userName: string;
  employeeId: string | null;
  workDate: string;
  shiftStart: string;
  shiftEnd: string;
  scheduledMinutes: number;
  clockInAt: string | null;
  clockOutAt: string | null;
  breakMinutes: number;
  actualMinutes: number;
  /** Actual less scheduled; negative when less was worked. */
  varianceMinutes: number;
  /** Time over the plan that counts as possible overtime. */
  extraMinutes: number;
  overtimeStatus: OvertimeStatus;
  approvedOvertimeMinutes: number;
  overtimeCategory: string | null;
  payableMinutes: number;
  isAbsent: boolean;
  status: TimesheetStatus;
  employeeNote: string | null;
  managerComment: string | null;
  exportedAt: string | null;
  /** Why it cannot be submitted yet, or null. */
  problem: string | null;
}

export interface TimesheetDecisionResult {
  done: number;
  skipped: string[];
}

export interface OvertimeCategoryView {
  id: string;
  name: string;
  multiplier: number;
  isActive: boolean;
}

export interface StaffContractView {
  userId: string;
  userName: string;
  contractedWeeklyHours: number | null;
  hourlyRate: number | null;
}

export interface PayrollExport {
  fileName: string;
  content: string;
  timesheets: number;
}
