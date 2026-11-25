export const VEHICLE_STATUSES = ['IN_SERVICE', 'OFF_ROAD', 'SOLD'] as const;
export type VehicleStatus = (typeof VEHICLE_STATUSES)[number];
export const VEHICLE_STATUS_LABELS: Record<VehicleStatus, string> = { IN_SERVICE: 'In service', OFF_ROAD: 'Off the road', SOLD: 'Sold or retired' };

export const TRANSPORT_BOOKING_STATUSES = ['REQUESTED', 'CONFIRMED', 'IN_PROGRESS', 'COMPLETED', 'CANCELLED'] as const;
export type TransportBookingStatus = (typeof TRANSPORT_BOOKING_STATUSES)[number];
export const TRANSPORT_BOOKING_STATUS_LABELS: Record<TransportBookingStatus, string> = {
  REQUESTED: 'Waiting to be confirmed',
  CONFIRMED: 'Confirmed',
  IN_PROGRESS: 'On the road',
  COMPLETED: 'Completed',
  CANCELLED: 'Cancelled',
};

export const VEHICLE_TYPES = ['Car', 'Minibus', 'Wheelchair accessible minibus', 'Van', 'Other'] as const;

/** The documents that decide whether a vehicle may be driven. Service is a warning, never a block. */
export const VEHICLE_DOCUMENT_KEYS = ['mot', 'tax', 'insurance', 'service'] as const;
export type VehicleDocumentKey = (typeof VEHICLE_DOCUMENT_KEYS)[number];
export const VEHICLE_DOCUMENT_LABELS: Record<VehicleDocumentKey, string> = { mot: 'MOT', tax: 'Road tax', insurance: 'Insurance', service: 'Service' };

export type VehicleComplianceState = 'COMPLIANT' | 'DUE_SOON' | 'EXPIRED' | 'NOT_RECORDED';

export interface VehicleDocumentStatus {
  state: VehicleComplianceState;
  dueDate: string | null;
  /** Negative once past. Null when no date is recorded. */
  daysRemaining: number | null;
}

export type VehicleDocuments = Record<VehicleDocumentKey, VehicleDocumentStatus>;

/** The checks a driver ticks before a journey. */
export const VEHICLE_INSPECTION_ITEMS = [
  'Tyres, including the spare',
  'Lights and indicators',
  'Brakes',
  'Windscreen, wipers and washer fluid',
  'Mirrors',
  'Seatbelts and wheelchair restraints',
  'Fluid levels (oil, coolant)',
  'Fuel level',
  'Ramp or lift works (if fitted)',
  'First aid kit and fire extinguisher',
  'Vehicle is clean and free of damage',
] as const;

export interface VehicleInspectionItemResult {
  item: string;
  ok: boolean;
  note?: string;
}

export interface VehicleInspectionView {
  id: string;
  inspectedAt: string;
  inspectorName: string;
  passed: boolean;
  defects: string | null;
  mileage: number | null;
  results: VehicleInspectionItemResult[];
}

export interface VehicleSummary {
  id: string;
  reference: string;
  careHomeId: string;
  careHomeName: string;
  registration: string;
  make: string | null;
  modelName: string | null;
  vehicleType: string;
  seats: number;
  wheelchairSpaces: number;
  status: VehicleStatus;
  mileage: number | null;
  documents: VehicleDocuments;
  /** Worst of MOT, tax and insurance. A vehicle that is EXPIRED cannot be booked. */
  roadworthiness: VehicleComplianceState;
  lastInspectionAt: string | null;
  lastInspectionPassed: boolean | null;
  inspectionOverdue: boolean;
}

export interface VehicleDetail extends VehicleSummary {
  notes: string | null;
  inspections: VehicleInspectionView[];
  upcomingBookings: TransportBookingSummary[];
  permissions: { canEdit: boolean; canInspect: boolean };
}

export type BookingConflictCode =
  | 'VEHICLE_NOT_IN_SERVICE'
  | 'VEHICLE_DOUBLE_BOOKED'
  | 'SEATS_EXCEEDED'
  | 'WHEELCHAIR_SPACES_EXCEEDED'
  | 'VEHICLE_DOCUMENT_EXPIRED'
  | 'VEHICLE_DOCUMENT_NOT_RECORDED'
  | 'DRIVER_DOUBLE_BOOKED'
  | 'DRIVER_LICENCE_NOT_VALID'
  | 'DRIVER_LICENCE_NOT_RECORDED';

export interface BookingConflict {
  code: BookingConflictCode;
  /** BLOCK stops the booking being confirmed. WARN is shown but allows it. */
  severity: 'BLOCK' | 'WARN';
  message: string;
}

export interface TransportBookingSummary {
  id: string;
  reference: string;
  careHomeId: string;
  careHomeName: string;
  vehicleId: string | null;
  vehicleRegistration: string | null;
  driverId: string | null;
  driverName: string | null;
  requestedById: string;
  requestedByName: string;
  purpose: string;
  destination: string;
  departAt: string;
  returnAt: string | null;
  passengerCount: number;
  wheelchairCount: number;
  /** Only ever a number here. Names are on the detail, for people allowed to see residents. */
  residentCount: number;
  status: TransportBookingStatus;
  conflicts: BookingConflict[];
}

export interface BookingResidentView {
  id: string;
  name: string;
}

export interface TransportBookingDetail extends TransportBookingSummary {
  notes: string | null;
  mileageStart: number | null;
  mileageEnd: number | null;
  /** Null when the viewer may not see residents; the count above still shows how many are travelling. */
  residents: BookingResidentView[] | null;
  permissions: { canEdit: boolean; canConfirm: boolean; canStart: boolean; canComplete: boolean; canCancel: boolean };
}

export interface DriverOption {
  id: string;
  name: string;
  /** Null when the licence does not expire. */
  licenceExpiresAt: string | null;
}

export interface DriverOptions {
  drivers: DriverOption[];
  /** False when the organisation has no driving licence records, so drivers cannot be checked. */
  licenceRecordsExist: boolean;
}

export interface TransportStats {
  vehiclesInService: number;
  complianceIssues: number;
  bookingsToday: number;
  upcomingBookings: number;
  inspectionsOverdue: number;
}
