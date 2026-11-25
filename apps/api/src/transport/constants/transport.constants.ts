export const VEHICLE_ENTITY = 'Vehicle';
export const TRANSPORT_BOOKING_ENTITY = 'TransportBooking';
export const VEHICLE_REFERENCE_PREFIX = 'VEH';
export const BOOKING_REFERENCE_PREFIX = 'TRP';

export const DAY_MS = 86_400_000;
export const HOUR_MS = 3_600_000;

/** A vehicle document this close to expiring shows as due soon. */
export const DOCUMENT_DUE_SOON_DAYS = 30;
/** Days before a vehicle document or service date when a reminder goes out, and on the day itself (0). */
export const DOCUMENT_REMINDER_MILESTONES = [60, 30, 7, 0] as const;
/** A trip with no return time is treated as lasting this long when checking for clashes. */
export const DEFAULT_TRIP_HOURS = 4;
/** A vehicle in service should be inspected at least this often. */
export const INSPECTION_INTERVAL_DAYS = 7;
/** Bookings in these states hold their vehicle and driver; a request does not. */
export const RESERVING_BOOKING_STATUSES = ['CONFIRMED', 'IN_PROGRESS'] as const;
export const OPEN_BOOKING_STATUSES = ['REQUESTED', 'CONFIRMED', 'IN_PROGRESS'] as const;
/** Registrations whose body starts with this are driving licences (held by the workforce module). */
export const DRIVING_LICENCE_BODY = 'driving licence';
