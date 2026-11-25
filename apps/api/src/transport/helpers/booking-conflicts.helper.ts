import type { BookingConflict } from '@growthplug-care/shared-types';
import { DEFAULT_TRIP_HOURS, HOUR_MS } from '../constants/transport.constants';
import type { ConflictCheckInput, ConflictVehicleFacts } from '../interfaces/transport-conflict.interface';
import { daysUntil } from './vehicle-compliance.helper';

/** When a trip ends for clash purposes: its return time, or a default length when none was given. */
export function tripEnd(departAt: Date, returnAt: Date | null): Date {
  return returnAt ?? new Date(departAt.getTime() + DEFAULT_TRIP_HOURS * HOUR_MS);
}

export function windowsOverlap(startA: Date, endA: Date, startB: Date, endB: Date): boolean {
  return startA < endB && startB < endA;
}

function vehicleDocumentConflicts(vehicle: ConflictVehicleFacts, departAt: Date): BookingConflict[] {
  const documents: Array<[string, Date | null]> = [['MOT', vehicle.motDue], ['road tax', vehicle.taxDue], ['insurance', vehicle.insuranceExpiry]];
  const found: BookingConflict[] = [];
  for (const [label, date] of documents) {
    if (!date) {
      found.push({ code: 'VEHICLE_DOCUMENT_NOT_RECORDED', severity: 'WARN', message: `${vehicle.registration} has no ${label} date recorded, so it cannot be checked.` });
    } else if (daysUntil(date, departAt) < 0) {
      found.push({ code: 'VEHICLE_DOCUMENT_EXPIRED', severity: 'BLOCK', message: `${vehicle.registration}’s ${label} will have expired by the day of the trip.` });
    }
  }
  return found;
}

/**
 * Everything that is wrong, or worth a warning, about putting this booking on this vehicle with this driver.
 * A BLOCK stops confirmation. Requests that have no vehicle yet only get the checks that do not need one.
 */
export function detectConflicts(input: ConflictCheckInput): BookingConflict[] {
  const { booking, vehicle, others, licences, organisationHasLicenceRecords } = input;
  const conflicts: BookingConflict[] = [];
  const end = tripEnd(booking.departAt, booking.returnAt);
  const clashes = others.filter((other) => other.id !== booking.id && windowsOverlap(booking.departAt, end, other.departAt, tripEnd(other.departAt, other.returnAt)));

  if (vehicle) {
    if (vehicle.status !== 'IN_SERVICE') conflicts.push({ code: 'VEHICLE_NOT_IN_SERVICE', severity: 'BLOCK', message: `${vehicle.registration} is not in service.` });
    if (clashes.some((other) => other.vehicleId === vehicle.id)) conflicts.push({ code: 'VEHICLE_DOUBLE_BOOKED', severity: 'BLOCK', message: `${vehicle.registration} is already booked for part of this time.` });
    const seatsNeeded = booking.passengerCount + (booking.driverId ? 1 : 0);
    if (seatsNeeded > vehicle.seats) conflicts.push({ code: 'SEATS_EXCEEDED', severity: 'BLOCK', message: `${vehicle.registration} has ${vehicle.seats} seats but ${seatsNeeded} are needed (passengers and driver).` });
    if (booking.wheelchairCount > vehicle.wheelchairSpaces) conflicts.push({ code: 'WHEELCHAIR_SPACES_EXCEEDED', severity: 'BLOCK', message: `${vehicle.registration} has ${vehicle.wheelchairSpaces} wheelchair space${vehicle.wheelchairSpaces === 1 ? '' : 's'} but ${booking.wheelchairCount} are needed.` });
    conflicts.push(...vehicleDocumentConflicts(vehicle, booking.departAt));
  }

  if (booking.driverId) {
    if (clashes.some((other) => other.driverId === booking.driverId)) conflicts.push({ code: 'DRIVER_DOUBLE_BOOKED', severity: 'BLOCK', message: 'The driver is already booked for part of this time.' });
    // A licence with no expiry date is valid. Only a driver with no valid licence on the day is a problem.
    const valid = licences.some((licence) => licence.userId === booking.driverId && (!licence.expiresAt || daysUntil(licence.expiresAt, booking.departAt) >= 0));
    if (!valid) {
      conflicts.push(
        organisationHasLicenceRecords
          ? { code: 'DRIVER_LICENCE_NOT_VALID', severity: 'BLOCK', message: 'The driver has no driving licence on record that is valid on the day of the trip.' }
          : { code: 'DRIVER_LICENCE_NOT_RECORDED', severity: 'WARN', message: 'Driving licences are not recorded yet, so the driver’s licence could not be checked.' },
      );
    }
  }
  return conflicts;
}

export function blockingConflicts(conflicts: BookingConflict[]): BookingConflict[] {
  return conflicts.filter((conflict) => conflict.severity === 'BLOCK');
}
