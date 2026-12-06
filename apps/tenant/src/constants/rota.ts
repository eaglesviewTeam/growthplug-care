import { ROTA_SHIFT_STATUS_LABELS, ROTA_SHIFT_TYPE_LABELS, type PermissionKey, type RotaShiftType } from '@growthplug-care/shared-types';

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
export const ROTA_TABS: { label: string; href: string; permission: PermissionKey }[] = [
  { label: 'Staff rota', href: '/rota/', permission: 'rota:view' },
  { label: 'My schedule', href: '/rota/my-schedule/', permission: 'rota:submit' },
];
export const EMPTY_SHIFT = { careHomeId: '', date: '', repeatUntil: '', weekdays: [] as string[], userIds: [] as string[], userId: '', shiftType: 'EARLY', startTime: '07:00', endTime: '15:00', breakMinutes: '30', requiredSkills: '', residentIds: [] as string[], departmentId: '', notes: '' };
