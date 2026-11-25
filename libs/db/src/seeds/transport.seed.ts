import type { PrismaClient } from '../generated-client';

const DAY = 86_400_000;
const HOUR = 3_600_000;
const today = () => new Date(new Date().setUTCHours(0, 0, 0, 0));
const daysFromNow = (days: number) => new Date(today().getTime() + days * DAY);
const at = (days: number, hour: number) => new Date(today().getTime() + days * DAY + hour * HOUR);

const DEMO_VEHICLES = [
  { home: 'OAK', registration: 'OK21 FRD', make: 'Ford', modelName: 'Transit Custom Minibus', vehicleType: 'Wheelchair accessible minibus', seats: 8, wheelchairSpaces: 2, motDays: 200, taxDays: 150, insuranceDays: 180, serviceDays: 40, mileage: 41200 },
  { home: 'OAK', registration: 'OK19 VWG', make: 'Volkswagen', modelName: 'Golf', vehicleType: 'Car', seats: 4, wheelchairSpaces: 0, motDays: 90, taxDays: 90, insuranceDays: 90, serviceDays: -10, mileage: 58900 },
  { home: 'WIL', registration: 'WC20 MBS', make: 'Mercedes', modelName: 'Sprinter', vehicleType: 'Minibus', seats: 12, wheelchairSpaces: 1, motDays: 12, taxDays: 120, insuranceDays: 120, serviceDays: 70, mileage: 77450 },
  { home: 'ELM', registration: 'EG18 VNX', make: 'Vauxhall', modelName: 'Vivaro', vehicleType: 'Van', seats: 3, wheelchairSpaces: 0, motDays: 60, taxDays: 60, insuranceDays: -5, serviceDays: 25, mileage: 102300 },
];

/**
 * Demonstration vehicles (one with expired insurance, one with an MOT about to lapse), inspections and bookings in
 * every state. No residents are attached, because residents are seeded separately.
 * Returns the counts, so the caller can set the VEH and TRP reference sequences.
 */
export async function seedTransport(
  prisma: PrismaClient,
  context: { organisationId: string; year: number; homes: Map<string, string>; users: Map<string, string> },
): Promise<{ vehicles: number; bookings: number }> {
  const { organisationId, year, homes, users } = context;
  const userId = (key: string) => users.get(key) as string;
  const vehicleIds = new Map<string, string>();

  for (const [index, vehicle] of DEMO_VEHICLES.entries()) {
    const row = await prisma.vehicle.create({
      data: {
        organisationId,
        careHomeId: homes.get(vehicle.home) as string,
        reference: `VEH-${year}-${String(index + 1).padStart(4, '0')}`,
        registration: vehicle.registration,
        make: vehicle.make,
        modelName: vehicle.modelName,
        vehicleType: vehicle.vehicleType,
        seats: vehicle.seats,
        wheelchairSpaces: vehicle.wheelchairSpaces,
        motDue: daysFromNow(vehicle.motDays),
        taxDue: daysFromNow(vehicle.taxDays),
        insuranceExpiry: daysFromNow(vehicle.insuranceDays),
        serviceDue: daysFromNow(vehicle.serviceDays),
        mileage: vehicle.mileage,
      },
    });
    vehicleIds.set(vehicle.registration, row.id);
  }

  const inspect = (registration: string, daysAgo: number, passed: boolean, inspector: string) =>
    prisma.vehicleInspection.create({
      data: {
        organisationId,
        vehicleId: vehicleIds.get(registration) as string,
        inspectedAt: new Date(Date.now() - daysAgo * DAY),
        inspectorId: userId(inspector),
        results: [{ item: 'Tyres, including the spare', ok: true }, { item: 'Lights and indicators', ok: passed, ...(passed ? {} : { note: 'Nearside brake light out' }) }, { item: 'Brakes', ok: true }],
        passed,
        defects: passed ? null : 'Nearside brake light is not working.',
        mileage: null,
      },
    });
  await inspect('OK21 FRD', 2, true, 'oakfield');
  await inspect('WC20 MBS', 3, false, 'willow');
  await inspect('EG18 VNX', 12, true, 'elm');

  const bookings = [
    { home: 'OAK', vehicle: 'OK21 FRD', driver: 'oakfield', requester: 'priya', purpose: 'Garden centre outing', destination: 'Riverside Garden Centre', departAt: at(1, 10), returnAt: at(1, 14), passengers: 5, wheelchairs: 1, status: 'CONFIRMED' as const },
    { home: 'OAK', vehicle: null, driver: null, requester: 'priya', purpose: 'Hospital outpatient appointment', destination: 'St Mary’s Hospital', departAt: at(3, 9), returnAt: null, passengers: 2, wheelchairs: 1, status: 'REQUESTED' as const },
    { home: 'WIL', vehicle: 'WC20 MBS', driver: 'willow', requester: 'willow', purpose: 'Church service', destination: 'St Anne’s Church', departAt: at(-6, 10), returnAt: at(-6, 13), passengers: 6, wheelchairs: 0, status: 'COMPLETED' as const },
    { home: 'ELM', vehicle: null, driver: null, requester: 'elm', purpose: 'Collect a delivery', destination: 'Cash and carry', departAt: at(-2, 8), returnAt: null, passengers: 1, wheelchairs: 0, status: 'CANCELLED' as const },
  ];
  for (const [index, booking] of bookings.entries()) {
    await prisma.transportBooking.create({
      data: {
        organisationId,
        careHomeId: homes.get(booking.home) as string,
        reference: `TRP-${year}-${String(index + 1).padStart(4, '0')}`,
        vehicleId: booking.vehicle ? vehicleIds.get(booking.vehicle) : null,
        driverId: booking.driver ? userId(booking.driver) : null,
        requestedById: userId(booking.requester),
        purpose: booking.purpose,
        destination: booking.destination,
        departAt: booking.departAt,
        returnAt: booking.returnAt,
        passengerCount: booking.passengers,
        wheelchairCount: booking.wheelchairs,
        residentIds: [],
        status: booking.status,
        mileageStart: booking.status === 'COMPLETED' ? 77380 : null,
        mileageEnd: booking.status === 'COMPLETED' ? 77450 : null,
      },
    });
  }
  return { vehicles: DEMO_VEHICLES.length, bookings: bookings.length };
}
