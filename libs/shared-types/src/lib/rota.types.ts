export const ROTA_SHIFT_TYPES = ['EARLY', 'LONG_DAY', 'LATE', 'NIGHT', 'DAY', 'WEEKEND', 'CUSTOM'] as const;
export type RotaShiftType = (typeof ROTA_SHIFT_TYPES)[number];
export const ROTA_SHIFT_TYPE_LABELS: Record<RotaShiftType, string> = { EARLY: 'Early', LONG_DAY: 'Long day', LATE: 'Late', NIGHT: 'Night', DAY: 'Day', WEEKEND: 'Weekend', CUSTOM: 'Custom' };

export const ROTA_SHIFT_STATUSES = ['DRAFT', 'PUBLISHED', 'CANCELLED'] as const;
export type RotaShiftStatus = (typeof ROTA_SHIFT_STATUSES)[number];
export const ROTA_SHIFT_STATUS_LABELS: Record<RotaShiftStatus, string> = { DRAFT: 'Draft', PUBLISHED: 'Published', CANCELLED: 'Cancelled' };

/** The most days one bulk or recurring request may cover. */
export const ROTA_MAXIMUM_RANGE_DAYS = 92;

export interface RotaShiftView {
  id: string;
  careHomeId: string;
  careHomeName: string;
  departmentId: string | null;
  departmentName: string | null;
  userId: string | null;
  userName: string | null;
  shiftDate: string;
  startTime: string;
  endTime: string;
  startAt: string;
  endAt: string;
  breakMinutes: number;
  shiftType: RotaShiftType;
  status: RotaShiftStatus;
  requiredSkills: string[];
  residentIds: string[];
  /** How many people the shift needs. */
  staffRequired: number;
  notes: string | null;
}

export interface RotaShiftsSaved {
  created: number;
  /** Dates or people left out, and why. */
  skipped: string[];
}

export interface RotaStaffOption {
  id: string;
  name: string;
}

export interface CareHandoverView {
  id: string;
  careHomeId: string;
  residentId: string | null;
  residentName: string | null;
  /** The residents the author cared for on the shift. */
  attendedResidents: { id: string; name: string }[];
  note: string;
  isImportant: boolean;
  authorId: string;
  authorName: string;
  createdAt: string;
  readByMe: boolean;
  readBy: string[];
}
