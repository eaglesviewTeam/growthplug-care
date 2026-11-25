import type { AdmissionTransitionKind, PermissionKey, ResidentStatus } from '@growthplug-care/shared-types';
import { DAY_MS, TRANSITION_PERMISSIONS } from '../constants/resident.constants';

/** Which status can follow which. DISCHARGED, DECEASED and DECLINED end the admission. */
export const RESIDENT_TRANSITIONS: Record<ResidentStatus, ResidentStatus[]> = {
  ENQUIRY: ['ASSESSMENT', 'DECLINED'],
  ASSESSMENT: ['OFFERED', 'DECLINED'],
  OFFERED: ['ADMITTED', 'DECLINED'],
  ADMITTED: ['ON_LEAVE', 'IN_HOSPITAL', 'DISCHARGED', 'DECEASED'],
  ON_LEAVE: ['ADMITTED', 'IN_HOSPITAL', 'DISCHARGED', 'DECEASED'],
  IN_HOSPITAL: ['ADMITTED', 'ON_LEAVE', 'DISCHARGED', 'DECEASED'],
  DISCHARGED: [],
  DECEASED: [],
  DECLINED: [],
};

export interface TransitionInput {
  reason?: string | null;
  /** The date the change took effect: admission, discharge or death. */
  date?: Date | null;
  roomId?: string | null;
  /** True when the record already has a room (reserved when the place was offered). */
  hasRoom?: boolean;
}

export function nextStatuses(current: ResidentStatus): ResidentStatus[] {
  return RESIDENT_TRANSITIONS[current] ?? [];
}

export function transitionKind(from: ResidentStatus, to: ResidentStatus): AdmissionTransitionKind {
  if (to === 'ADMITTED') return from === 'OFFERED' ? 'ADMIT' : 'RETURN';
  if (to === 'ON_LEAVE') return 'LEAVE';
  if (to === 'IN_HOSPITAL') return 'HOSPITAL';
  if (to === 'DECLINED') return 'DECLINE';
  if (to === 'DISCHARGED') return 'DISCHARGE';
  if (to === 'DECEASED') return 'DECEASED';
  return 'ADVANCE';
}

/** Returning from leave or hospital only resumes the stay, so it needs the edit permission, not room assignment. */
export function transitionPermission(from: ResidentStatus, to: ResidentStatus): PermissionKey {
  if (to === 'ADMITTED' && from !== 'OFFERED') return 'resident:edit';
  return TRANSITION_PERMISSIONS[to];
}

/** A plain-language reason the change is not allowed, or null when it is. `now` keeps dates honest. */
export function checkTransition(from: ResidentStatus, to: ResidentStatus, input: TransitionInput, now = new Date()): string | null {
  if (from === to) return 'The resident already has that status.';
  if (!nextStatuses(from).includes(to)) return `A resident who is ${label(from)} cannot be changed to ${label(to)}.`;
  const reason = input.reason?.trim() ?? '';
  const kind = transitionKind(from, to);
  if (kind === 'DECLINE' && reason.length < 3) return 'Say why the place was declined.';
  if (kind === 'DISCHARGE' && reason.length < 3) return 'Say why the resident is leaving.';
  if ((kind === 'DISCHARGE' || kind === 'DECEASED') && !input.date) return 'Enter the date.';
  if ((kind === 'DISCHARGE' || kind === 'DECEASED') && input.date && input.date.getTime() > now.getTime() + DAY_MS) return 'The date cannot be in the future.';
  if (kind === 'ADMIT') {
    if (!input.roomId && !input.hasRoom) return 'Choose a room before admitting.';
    if (!input.date) return 'Enter the admission date.';
  }
  return null;
}

/** Statuses where moving between rooms makes sense. */
export function canMoveRoom(status: ResidentStatus): boolean {
  return status === 'ADMITTED' || status === 'ON_LEAVE' || status === 'IN_HOSPITAL';
}

function label(status: ResidentStatus): string {
  return status.toLowerCase().replace(/_/g, ' ');
}
