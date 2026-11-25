import { checkCanSetRoomStatus, checkRoomForResident, deriveRoomStatus, freeBeds } from './room-status.helper';

describe('room status', () => {
  it('is occupied when every bed is in use', () => {
    expect(deriveRoomStatus({ status: 'AVAILABLE', capacity: 1, occupants: 1, reservations: 0 })).toBe('OCCUPIED');
    expect(deriveRoomStatus({ status: 'AVAILABLE', capacity: 2, occupants: 2, reservations: 0 })).toBe('OCCUPIED');
  });

  it('stays available while a shared room has a free bed', () => {
    expect(deriveRoomStatus({ status: 'OCCUPIED', capacity: 2, occupants: 1, reservations: 0 })).toBe('AVAILABLE');
  });

  it('is reserved when a place has been offered', () => {
    expect(deriveRoomStatus({ status: 'AVAILABLE', capacity: 1, occupants: 0, reservations: 1 })).toBe('RESERVED');
  });

  it('keeps a room out of service until someone changes it', () => {
    expect(deriveRoomStatus({ status: 'OUT_OF_SERVICE', capacity: 1, occupants: 0, reservations: 0 })).toBe('OUT_OF_SERVICE');
  });

  it('will not take a room out of service while someone is using or holding it', () => {
    expect(checkCanSetRoomStatus('OUT_OF_SERVICE', { occupants: 1, reservations: 0 })).toMatch(/Move/);
    expect(checkCanSetRoomStatus('OUT_OF_SERVICE', { occupants: 0, reservations: 1 })).toMatch(/Move/);
    expect(checkCanSetRoomStatus('OUT_OF_SERVICE', { occupants: 0, reservations: 0 })).toBeNull();
    expect(checkCanSetRoomStatus('AVAILABLE', { occupants: 1, reservations: 0 })).toBeNull();
  });

  it('checks a room is fit for a resident', () => {
    const base = { roomCareHomeId: 'h1', residentCareHomeId: 'h1', status: 'AVAILABLE' as const, capacity: 1, occupants: 0, reservedForOthers: 0 };
    expect(checkRoomForResident(base)).toBeNull();
    expect(checkRoomForResident({ ...base, roomCareHomeId: 'h2' })).toMatch(/different care home/);
    expect(checkRoomForResident({ ...base, status: 'OUT_OF_SERVICE' })).toMatch(/out of service/);
    expect(checkRoomForResident({ ...base, occupants: 1 })).toMatch(/full/);
    expect(checkRoomForResident({ ...base, reservedForOthers: 1 })).toMatch(/reserved for someone else/);
    expect(checkRoomForResident({ ...base, capacity: 2, occupants: 1 })).toBeNull();
  });

  it('counts the beds left to fill', () => {
    expect(freeBeds({ status: 'AVAILABLE', capacity: 2, occupants: 1, reservations: 0 })).toBe(1);
    expect(freeBeds({ status: 'RESERVED', capacity: 1, occupants: 0, reservations: 1 })).toBe(0);
    expect(freeBeds({ status: 'OUT_OF_SERVICE', capacity: 2, occupants: 0, reservations: 0 })).toBe(0);
  });
});
