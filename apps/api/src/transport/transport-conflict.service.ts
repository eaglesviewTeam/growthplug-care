import { Injectable } from '@nestjs/common';
import { PrismaService } from '@growthplug-care/db';
import type { BookingConflict } from '@growthplug-care/shared-types';
import { DAY_MS, DRIVING_LICENCE_BODY, RESERVING_BOOKING_STATUSES } from './constants/transport.constants';
import { detectConflicts, tripEnd } from './helpers/booking-conflicts.helper';
import type { ConflictBookingFacts, ConflictVehicleFacts, DriverLicenceFacts } from './interfaces/transport-conflict.interface';

/** What a booking row needs to be checked. */
interface BookingToCheck {
  id: string;
  organisationId: string;
  vehicleId: string | null;
  driverId: string | null;
  departAt: Date;
  returnAt: Date | null;
  passengerCount: number;
  wheelchairCount: number;
  status: string;
}

/** Loads the surrounding bookings, vehicles and driving licences once, then runs the pure conflict check for each booking. */
@Injectable()
export class TransportConflictService {
  constructor(private readonly prisma: PrismaService) {}

  /** Driving licences are kept as workforce registrations. Read here only, never changed. */
  async licences(organisationId: string): Promise<{ licences: DriverLicenceFacts[]; exist: boolean }> {
    const rows = await this.prisma.staffRegistration.findMany({
      where: { organisationId, body: { startsWith: DRIVING_LICENCE_BODY, mode: 'insensitive' } },
      select: { userId: true, expiresAt: true },
    });
    return { licences: rows, exist: rows.length > 0 };
  }

  /** Conflicts for each booking, by booking id. Cancelled and finished bookings have none worth showing. */
  async forBookings(rows: BookingToCheck[]): Promise<Map<string, BookingConflict[]>> {
    const result = new Map<string, BookingConflict[]>();
    const live = rows.filter((row) => row.status === 'REQUESTED' || row.status === 'CONFIRMED');
    if (!live.length) return result;
    const organisationId = live[0].organisationId;
    const vehicleIds = [...new Set(live.map((row) => row.vehicleId).filter((id): id is string => !!id))];
    const driverIds = [...new Set(live.map((row) => row.driverId).filter((id): id is string => !!id))];
    const earliest = new Date(Math.min(...live.map((row) => row.departAt.getTime())) - DAY_MS);
    const latest = new Date(Math.max(...live.map((row) => tripEnd(row.departAt, row.returnAt).getTime())) + DAY_MS);

    const [vehicles, nearby, licenceInfo] = await Promise.all([
      vehicleIds.length ? this.prisma.vehicle.findMany({ where: { organisationId, id: { in: vehicleIds } } }) : Promise.resolve([]),
      vehicleIds.length || driverIds.length
        ? this.prisma.transportBooking.findMany({
            where: { organisationId, status: { in: [...RESERVING_BOOKING_STATUSES] as never[] }, departAt: { gte: earliest, lte: latest }, OR: [...(vehicleIds.length ? [{ vehicleId: { in: vehicleIds } }] : []), ...(driverIds.length ? [{ driverId: { in: driverIds } }] : [])] },
            select: { id: true, vehicleId: true, driverId: true, departAt: true, returnAt: true, status: true },
          })
        : Promise.resolve([]),
      this.licences(organisationId),
    ]);
    const vehicleById = new Map<string, ConflictVehicleFacts>(vehicles.map((vehicle) => [vehicle.id, vehicle as ConflictVehicleFacts]));

    for (const row of live) {
      const others = (nearby as ConflictBookingFacts[]).filter((other) => other.vehicleId === row.vehicleId || (row.driverId !== null && other.driverId === row.driverId));
      result.set(
        row.id,
        detectConflicts({
          booking: { id: row.id, departAt: row.departAt, returnAt: row.returnAt, passengerCount: row.passengerCount, wheelchairCount: row.wheelchairCount, driverId: row.driverId },
          vehicle: row.vehicleId ? (vehicleById.get(row.vehicleId) ?? null) : null,
          others,
          licences: licenceInfo.licences,
          organisationHasLicenceRecords: licenceInfo.exist,
        }),
      );
    }
    return result;
  }

  /** The same check for a proposed vehicle and driver that are not stored on the booking yet. */
  async forProposal(row: BookingToCheck, vehicleId: string | null, driverId: string | null): Promise<BookingConflict[]> {
    const proposed = { ...row, vehicleId, driverId, status: 'REQUESTED' };
    return (await this.forBookings([proposed])).get(row.id) ?? [];
  }
}
