import type { TransportBookingStatus, VehicleStatus } from '@growthplug-care/shared-types';

export interface ConflictBookingFacts {
  id: string;
  vehicleId: string | null;
  driverId: string | null;
  departAt: Date;
  returnAt: Date | null;
  status: TransportBookingStatus;
}

export interface ConflictVehicleFacts {
  id: string;
  registration: string;
  status: VehicleStatus;
  seats: number;
  wheelchairSpaces: number;
  motDue: Date | null;
  taxDue: Date | null;
  insuranceExpiry: Date | null;
}

export interface DriverLicenceFacts {
  userId: string;
  /** Null when the licence does not expire. */
  expiresAt: Date | null;
}

export interface ConflictCheckInput {
  booking: {
    id?: string;
    departAt: Date;
    returnAt: Date | null;
    passengerCount: number;
    wheelchairCount: number;
    driverId: string | null;
  };
  vehicle: ConflictVehicleFacts | null;
  /** Other bookings that hold a vehicle or driver (already limited to reserving statuses). */
  others: ConflictBookingFacts[];
  licences: DriverLicenceFacts[];
  /** False when the organisation holds no driving licence records at all. */
  organisationHasLicenceRecords: boolean;
}

export interface VehicleDateFacts {
  motDue: Date | null;
  taxDue: Date | null;
  insuranceExpiry: Date | null;
  serviceDue: Date | null;
}
