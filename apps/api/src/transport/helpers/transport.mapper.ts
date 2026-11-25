import type { BookingConflict, TransportBookingSummary, VehicleInspectionView, VehicleSummary } from '@growthplug-care/shared-types';
import { INSPECTION_INTERVAL_DAYS, DAY_MS } from '../constants/transport.constants';
import { roadworthiness, vehicleDocuments } from './vehicle-compliance.helper';

export const VEHICLE_INCLUDE = { careHome: { select: { name: true } } } as const;
export const BOOKING_INCLUDE = { careHome: { select: { name: true } }, vehicle: { select: { registration: true } } } as const;

export interface LastInspection {
  inspectedAt: Date;
  passed: boolean;
}

export function toVehicleSummary(row: any, lastInspection: LastInspection | null, now = new Date()): VehicleSummary {
  const documents = vehicleDocuments(row, now);
  const stale = !lastInspection || now.getTime() - lastInspection.inspectedAt.getTime() > INSPECTION_INTERVAL_DAYS * DAY_MS;
  return {
    id: row.id,
    reference: row.reference,
    careHomeId: row.careHomeId,
    careHomeName: row.careHome.name,
    registration: row.registration,
    make: row.make,
    modelName: row.modelName,
    vehicleType: row.vehicleType,
    seats: row.seats,
    wheelchairSpaces: row.wheelchairSpaces,
    status: row.status,
    mileage: row.mileage,
    documents,
    roadworthiness: roadworthiness(documents),
    lastInspectionAt: lastInspection?.inspectedAt.toISOString() ?? null,
    lastInspectionPassed: lastInspection?.passed ?? null,
    inspectionOverdue: row.status === 'IN_SERVICE' && stale,
  };
}

export function toInspection(row: any, names: Map<string, string>): VehicleInspectionView {
  return {
    id: row.id,
    inspectedAt: row.inspectedAt.toISOString(),
    inspectorName: names.get(row.inspectorId) ?? 'Unknown',
    passed: row.passed,
    defects: row.defects,
    mileage: row.mileage,
    results: Array.isArray(row.results) ? (row.results as VehicleInspectionView['results']) : [],
  };
}

/** The booking as the list shows it. Resident names never appear here, only how many are travelling. */
export function toBookingSummary(row: any, names: Map<string, string>, conflicts: BookingConflict[]): TransportBookingSummary {
  return {
    id: row.id,
    reference: row.reference,
    careHomeId: row.careHomeId,
    careHomeName: row.careHome.name,
    vehicleId: row.vehicleId,
    vehicleRegistration: row.vehicle?.registration ?? null,
    driverId: row.driverId,
    driverName: row.driverId ? (names.get(row.driverId) ?? null) : null,
    requestedById: row.requestedById,
    requestedByName: names.get(row.requestedById) ?? 'Unknown',
    purpose: row.purpose,
    destination: row.destination,
    departAt: row.departAt.toISOString(),
    returnAt: row.returnAt?.toISOString() ?? null,
    passengerCount: row.passengerCount,
    wheelchairCount: row.wheelchairCount,
    residentCount: Array.isArray(row.residentIds) ? row.residentIds.length : 0,
    status: row.status,
    conflicts,
  };
}
