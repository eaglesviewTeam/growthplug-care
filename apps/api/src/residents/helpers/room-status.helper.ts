import type { RoomStatus } from '@growthplug-care/shared-types';

export interface RoomUsage {
  /** The status held on the room: OUT_OF_SERVICE is only ever set by hand. */
  status: RoomStatus;
  capacity: number;
  /** Residents whose bed is in this room right now (admitted, on leave or in hospital). */
  occupants: number;
  /** Residents offered a place with this room held for them. */
  reservations: number;
}

/** What the room's status should be, given who lives in it. A room taken out of service stays that way. */
export function deriveRoomStatus(usage: RoomUsage): RoomStatus {
  if (usage.status === 'OUT_OF_SERVICE') return 'OUT_OF_SERVICE';
  if (usage.occupants >= usage.capacity) return 'OCCUPIED';
  if (usage.reservations > 0) return 'RESERVED';
  return 'AVAILABLE';
}

/** A plain reason a room cannot be taken out of service, or null. */
export function checkCanSetRoomStatus(next: RoomStatus, usage: Pick<RoomUsage, 'occupants' | 'reservations'>): string | null {
  if (next === 'OUT_OF_SERVICE' && (usage.occupants > 0 || usage.reservations > 0)) return 'Move the residents out of this room first.';
  return null;
}

export interface AdmissionRoomCheck {
  roomCareHomeId: string;
  residentCareHomeId: string;
  status: RoomStatus;
  capacity: number;
  occupants: number;
  /** Reservations held for someone other than this resident. */
  reservedForOthers: number;
}

/** A plain reason the resident cannot go in this room, or null. A room reserved for this resident is fine. */
export function checkRoomForResident(room: AdmissionRoomCheck): string | null {
  if (room.roomCareHomeId !== room.residentCareHomeId) return 'That room is in a different care home.';
  if (room.status === 'OUT_OF_SERVICE') return 'That room is out of service.';
  if (room.occupants >= room.capacity) return 'That room is already full.';
  if (room.occupants + room.reservedForOthers >= room.capacity) return 'That room is reserved for someone else.';
  return null;
}

/** Beds that can still be filled: capacity less the beds in use or held. Rooms out of service have none. */
export function freeBeds(usage: RoomUsage): number {
  if (usage.status === 'OUT_OF_SERVICE') return 0;
  return Math.max(0, usage.capacity - usage.occupants - usage.reservations);
}
