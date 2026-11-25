import { blockingConflicts, detectConflicts, tripEnd } from './booking-conflicts.helper';
import type { ConflictCheckInput } from '../interfaces/transport-conflict.interface';

const d = (value: string) => new Date(value);
const vehicle = { id: 'v1', registration: 'AB12 CDE', status: 'IN_SERVICE' as const, seats: 8, wheelchairSpaces: 1, motDue: d('2027-01-01'), taxDue: d('2027-01-01'), insuranceExpiry: d('2027-01-01') };

function input(overrides: Partial<ConflictCheckInput> = {}, booking: Partial<ConflictCheckInput['booking']> = {}): ConflictCheckInput {
  return {
    booking: { id: 'b1', departAt: d('2026-06-12T10:00:00Z'), returnAt: d('2026-06-12T14:00:00Z'), passengerCount: 4, wheelchairCount: 0, driverId: 'u1', ...booking },
    vehicle,
    others: [],
    licences: [{ userId: 'u1', expiresAt: null }],
    organisationHasLicenceRecords: true,
    ...overrides,
  };
}
const codes = (value: ReturnType<typeof detectConflicts>) => value.map((conflict) => conflict.code);

describe('detectConflicts', () => {
  it('finds nothing wrong with a sound booking', () => expect(detectConflicts(input())).toEqual([]));

  it('blocks a vehicle that is not in service', () => expect(codes(detectConflicts(input({ vehicle: { ...vehicle, status: 'OFF_ROAD' } })))).toContain('VEHICLE_NOT_IN_SERVICE'));

  it('blocks a vehicle booked for an overlapping time, but not for the next slot', () => {
    const clash = { id: 'b2', vehicleId: 'v1', driverId: 'u9', departAt: d('2026-06-12T13:00:00Z'), returnAt: d('2026-06-12T16:00:00Z'), status: 'CONFIRMED' as const };
    expect(codes(detectConflicts(input({ others: [clash] })))).toContain('VEHICLE_DOUBLE_BOOKED');
    const after = { ...clash, departAt: d('2026-06-12T14:00:00Z') };
    expect(codes(detectConflicts(input({ others: [after] })))).not.toContain('VEHICLE_DOUBLE_BOOKED');
  });

  it('treats a trip with no return time as lasting a default length', () => {
    expect(tripEnd(d('2026-06-12T10:00:00Z'), null).toISOString()).toBe('2026-06-12T14:00:00.000Z');
    const other = { id: 'b2', vehicleId: 'v1', driverId: null, departAt: d('2026-06-12T13:00:00Z'), returnAt: null, status: 'IN_PROGRESS' as const };
    expect(codes(detectConflicts(input({ others: [other] }, { returnAt: null })))).toContain('VEHICLE_DOUBLE_BOOKED');
  });

  it('ignores the booking itself when checking for clashes', () => {
    const self = { id: 'b1', vehicleId: 'v1', driverId: 'u1', departAt: d('2026-06-12T10:00:00Z'), returnAt: d('2026-06-12T14:00:00Z'), status: 'CONFIRMED' as const };
    expect(detectConflicts(input({ others: [self] }))).toEqual([]);
  });

  it('counts the driver as a seat', () => {
    expect(codes(detectConflicts(input({}, { passengerCount: 8 })))).toContain('SEATS_EXCEEDED');
    expect(codes(detectConflicts(input({}, { passengerCount: 7 })))).not.toContain('SEATS_EXCEEDED');
  });

  it('blocks too many wheelchairs', () => expect(codes(detectConflicts(input({}, { wheelchairCount: 2 })))).toContain('WHEELCHAIR_SPACES_EXCEEDED'));

  it('blocks a document that will have expired by the trip, and warns about a missing one', () => {
    const expired = detectConflicts(input({ vehicle: { ...vehicle, motDue: d('2026-06-11') } }));
    expect(expired.find((conflict) => conflict.code === 'VEHICLE_DOCUMENT_EXPIRED')).toMatchObject({ severity: 'BLOCK' });
    const missing = detectConflicts(input({ vehicle: { ...vehicle, taxDue: null } }));
    expect(missing.find((conflict) => conflict.code === 'VEHICLE_DOCUMENT_NOT_RECORDED')).toMatchObject({ severity: 'WARN' });
    expect(blockingConflicts(missing)).toEqual([]);
  });

  it('blocks a driver who is already out', () => {
    const other = { id: 'b2', vehicleId: 'v2', driverId: 'u1', departAt: d('2026-06-12T11:00:00Z'), returnAt: d('2026-06-12T12:00:00Z'), status: 'CONFIRMED' as const };
    expect(codes(detectConflicts(input({ others: [other] })))).toContain('DRIVER_DOUBLE_BOOKED');
  });

  it('blocks a driver without a valid licence when licences are recorded, warns when they are not', () => {
    const expired = detectConflicts(input({ licences: [{ userId: 'u1', expiresAt: d('2026-06-01') }] }));
    expect(expired.find((conflict) => conflict.code === 'DRIVER_LICENCE_NOT_VALID')).toMatchObject({ severity: 'BLOCK' });
    const none = detectConflicts(input({ licences: [], organisationHasLicenceRecords: false }));
    expect(none.find((conflict) => conflict.code === 'DRIVER_LICENCE_NOT_RECORDED')).toMatchObject({ severity: 'WARN' });
    expect(blockingConflicts(none)).toEqual([]);
  });

  it('only runs the vehicle checks once a vehicle is chosen', () => expect(detectConflicts(input({ vehicle: null }, { passengerCount: 30 }))).toEqual([]));
});
