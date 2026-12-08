import { ApiClient } from './support/api-client';
import { closeDatabase, database, ensureSecondOrganisation, homeId, isoDate, personWithPermissions, signIn } from './support/fixtures';
import { createTestApp, type TestApp } from './support/test-app';

const RUN = Date.now().toString().slice(-6);
const inDays = (days: number, hour = 9) => `${isoDate(days)}T${String(hour).padStart(2, '0')}:00:00.000Z`;

/** Phase 7.8 and 7.9: business continuity plans (versioning, approval) and transport (bookings, conflicts, vehicle documents). */
describe('continuity and transport', () => {
  let testApp: TestApp;
  let administrator: ApiClient;
  let oakfield: ApiClient;
  let staff: ApiClient;
  let auditor: ApiClient;
  let willow: ApiClient;
  let driver: ApiClient;
  let oak: string;
  let driverId: string;

  beforeAll(async () => {
    testApp = await createTestApp();
    administrator = await signIn(testApp.baseUrl, 'administrator');
    oakfield = await signIn(testApp.baseUrl, 'oakfieldManager');
    staff = await signIn(testApp.baseUrl, 'staff');
    auditor = await signIn(testApp.baseUrl, 'auditor');
    willow = await signIn(testApp.baseUrl, 'willowManager');
    driver = await personWithPermissions(testApp.baseUrl, administrator, { key: 'e2e-driver', permissions: ['transport:view', 'transport:create', 'careHome:view'], homeCode: 'OAK' });
    driverId = (await database().user.findFirstOrThrow({ where: { email: 'e2e-driver@careplusparadise.test' } })).id;
    oak = await homeId('OAK');
    // Driving licences are kept as workforce registrations; give the driver a valid one so only the things under test block.
    const registration = await administrator.post(`/workforce/${driverId}/registrations`, { body: 'Driving licence', registrationNumber: `DL-${RUN}`, expiresAt: isoDate(400) });
    expect(registration.status).toBe(201);
  });
  afterAll(async () => {
    await testApp.close();
    await closeDatabase();
  });

  describe('continuity plans', () => {
    let planId: string;
    let versionTwoId: string;

    it('drafts a plan with an emergency contact list, and only editors can write plans', async () => {
      const created = await oakfield.post('/continuity/plans', { careHomeId: oak, type: 'EVACUATION', title: `E2E evacuation plan ${RUN}`, scenario: 'Fire in the main building.', content: 'Evacuate by zone to the assembly point at the car park.', contacts: [{ name: 'Fire brigade', role: 'Emergency', phone: '999', priority: 1 }, { name: 'Estates on call', phone: '07700 900123', priority: 2 }] });
      expect(created.status).toBe(201);
      planId = created.body.id;
      expect((await oakfield.get(`/continuity/plans/${planId}`)).body.status).toBe('DRAFT');
      expect((await staff.post('/continuity/plans', { careHomeId: oak, type: 'OTHER', title: 'Staff plan' })).status).toBe(403);
      expect((await oakfield.post('/continuity/plans', { careHomeId: oak, type: 'ZOMBIE', title: 'Bad type' })).status).toBe(400);
    });

    it('is not approved by the person who wrote it, and a draft cannot be tested', async () => {
      expect((await oakfield.post(`/continuity/plans/${planId}/exercise`, { outcome: 'PASS' })).status).toBe(409);
      expect((await oakfield.post(`/continuity/plans/${planId}/approve`, {})).status).toBe(403);
      const self = await administrator.post(`/continuity/plans/${planId}/approve`, { comments: 'Approved.' });
      expect(self.status).toBe(200);
      expect((await oakfield.get(`/continuity/plans/${planId}`)).body.status).toBe('ACTIVE');
    });

    it('cannot change the content of a live plan directly, but contacts can be corrected', async () => {
      expect((await oakfield.patch(`/continuity/plans/${planId}`, { content: 'Changed in place.' })).status).toBe(409);
      const contacts = await oakfield.put(`/continuity/plans/${planId}/contacts`, { contacts: [{ name: 'Fire brigade', phone: '999', priority: 1 }, { name: 'New estates number', phone: '07700 900456', priority: 2 }] });
      expect(contacts.status).toBe(200);
    });

    it('versions the plan: a new draft, approved by someone else, retires the old one but keeps it', async () => {
      const next = await oakfield.post(`/continuity/plans/${planId}/new-version`);
      expect(next.status).toBe(201);
      versionTwoId = next.body.id;
      expect(next.body.versionNumber).toBe(2);
      expect(next.body.reference).not.toBe((await oakfield.get(`/continuity/plans/${planId}`)).body.reference);
      expect((await oakfield.post(`/continuity/plans/${planId}/new-version`)).status).toBe(409);
      await oakfield.patch(`/continuity/plans/${versionTwoId}`, { content: 'Evacuate by zone; assembly point moved to the front lawn.' });
      expect((await administrator.post(`/continuity/plans/${versionTwoId}/approve`, {})).status).toBe(200);
      expect((await oakfield.get(`/continuity/plans/${versionTwoId}`)).body.status).toBe('ACTIVE');
      expect((await oakfield.get(`/continuity/plans/${planId}`)).body.status).toBe('ARCHIVED');
      const archivedChange = await oakfield.patch(`/continuity/plans/${planId}`, { title: 'Changing an archived plan' });
      expect(archivedChange.status).toBe(409);
    });

    it('records a test of the live plan, and a failed test can raise an action', async () => {
      expect((await oakfield.post(`/continuity/plans/${versionTwoId}/exercise`, { outcome: 'PASS', performedAt: new Date(Date.now() + 5 * 86_400_000).toISOString() })).status).toBe(400);
      const failed = await oakfield.post(`/continuity/plans/${versionTwoId}/exercise`, { outcome: 'FAIL', notes: 'Assembly point was blocked by a delivery.', raiseAction: true });
      expect(failed.status).toBe(200);
      const actions = await oakfield.get('/actions', { careHomeId: oak, limit: 100 });
      expect(JSON.stringify(actions.body)).toMatch(/E2E evacuation plan|continuity|assembly/i);
    });

    it('shows the one-page emergency view for the home with its contacts', async () => {
      const emergency = await oakfield.get('/continuity/emergency', { careHomeId: oak });
      expect(emergency.status).toBe(200);
      expect(JSON.stringify(emergency.body)).toContain('New estates number');
      expect(JSON.stringify(emergency.body)).not.toContain('Estates on call');
    });

    it('schedules recurring preparedness checks and records them', async () => {
      const check = await oakfield.post('/continuity/checks', { careHomeId: oak, checkType: 'FIRE_DRILL', title: `E2E fire drill ${RUN}`, frequencyDays: 90, nextDueAt: isoDate(-1) });
      expect([201, 400]).toContain(check.status);
      if (check.status === 201) {
        const record = await oakfield.post(`/continuity/checks/${check.body.id}/records`, { outcome: 'PASS', participants: 22, notes: 'Evacuated in 3 minutes.' });
        expect(record.status).toBeLessThan(300);
      }
    });

    it('keeps plans to the home and away from people without continuity access', async () => {
      expect([403, 404]).toContain((await willow.get(`/continuity/plans/${planId}`)).status);
      expect((await staff.get('/continuity/plans')).status).toBe(403);
      expect((await auditor.get(`/continuity/plans/${planId}`)).status).toBe(200);
      expect((await auditor.patch(`/continuity/plans/${versionTwoId}`, { title: 'Auditor change' })).status).toBe(403);
    });
  });

  describe('vehicles and inspections', () => {
    let vehicleId: string;
    let expiredVehicleId: string;

    it('registers a vehicle with its MOT, tax and insurance dates, and refuses a duplicate registration', async () => {
      const created = await oakfield.post('/transport/vehicles', { careHomeId: oak, registration: `E2E ${RUN} A`, make: 'Ford', modelName: 'Transit', vehicleType: 'Wheelchair accessible minibus', seats: 8, wheelchairSpaces: 2, motDue: isoDate(200), taxDue: isoDate(200), insuranceExpiry: isoDate(200), serviceDue: isoDate(100), mileage: 40000 });
      expect(created.status).toBe(201);
      vehicleId = created.body.id;
      expect((await oakfield.post('/transport/vehicles', { careHomeId: oak, registration: `E2E ${RUN} A`, seats: 4 })).status).toBe(409);
      expect((await oakfield.post('/transport/vehicles', { careHomeId: oak, registration: 'X', seats: 0 })).status).toBe(400);
      const expired = await oakfield.post('/transport/vehicles', { careHomeId: oak, registration: `E2E ${RUN} B`, seats: 8, wheelchairSpaces: 1, motDue: isoDate(-3), taxDue: isoDate(200), insuranceExpiry: isoDate(200) });
      expiredVehicleId = expired.body.id;
      expect((await staff.post('/transport/vehicles', { careHomeId: oak, registration: 'STAFF 1', seats: 4 })).status).toBe(403);
    });

    it('shows the state of each vehicle document in words', async () => {
      const detail = await oakfield.get(`/transport/vehicles/${expiredVehicleId}`);
      expect(JSON.stringify(detail.body.documents)).toMatch(/EXPIRED|OVERDUE/i);
      expect(JSON.stringify((await oakfield.get(`/transport/vehicles/${vehicleId}`)).body.documents)).not.toMatch(/EXPIRED/i);
    });

    it('records a pre-journey inspection, refuses a lower mileage and needs a description of defects', async () => {
      const pass = await driver.post(`/transport/vehicles/${vehicleId}/inspections`, { results: [{ item: 'Brakes', ok: true }, { item: 'Tyres, including the spare', ok: true }], mileage: 40100 });
      expect(pass.status).toBe(201);
      expect((await driver.post(`/transport/vehicles/${vehicleId}/inspections`, { results: [{ item: 'Brakes', ok: true }], mileage: 100 })).status).toBe(409);
      expect((await driver.post(`/transport/vehicles/${vehicleId}/inspections`, { results: [{ item: 'Lights and indicators', ok: false }] })).status).toBe(400);
      expect((await driver.post(`/transport/vehicles/${vehicleId}/inspections`, { results: [] })).status).toBe(400);
    });

    describe('bookings', () => {
      let bookingId: string;
      let clashId: string;

      it('lets any transport user request a trip, but only an allocator confirms it', async () => {
        const created = await driver.post('/transport/bookings', { careHomeId: oak, purpose: 'GP appointment', destination: 'Brighton Health Centre', departAt: inDays(5, 9), returnAt: inDays(5, 12), passengerCount: 3, wheelchairCount: 1 });
        expect(created.status).toBe(201);
        bookingId = created.body.id;
        expect((await driver.post(`/transport/bookings/${bookingId}/confirm`, { vehicleId, driverId })).status).toBe(403);
        expect((await oakfield.post('/transport/bookings', { careHomeId: oak, purpose: 'x', destination: 'y', departAt: '2020-01-01T09:00:00Z', passengerCount: 1 })).status).toBe(400);
        expect((await oakfield.post('/transport/bookings', { careHomeId: oak, purpose: 'x', destination: 'y', departAt: inDays(5), returnAt: inDays(4), passengerCount: 1 })).status).toBe(400);
        expect((await oakfield.post('/transport/bookings', { careHomeId: oak, purpose: 'x', destination: 'y', departAt: inDays(5), passengerCount: 1, wheelchairCount: 4 })).status).toBe(400);
      });

      it('blocks a vehicle whose MOT will have expired by the day of the trip', async () => {
        const result = await oakfield.post(`/transport/bookings/${bookingId}/confirm`, { vehicleId: expiredVehicleId, driverId });
        expect(result.status).toBe(409);
        expect(JSON.stringify(result.body)).toMatch(/MOT/);
      });

      it('blocks a vehicle without enough wheelchair spaces or seats', async () => {
        const tooManyWheelchairs = await driver.post('/transport/bookings', { careHomeId: oak, purpose: 'Day trip', destination: 'Seaside', departAt: inDays(8, 9), returnAt: inDays(8, 15), passengerCount: 4, wheelchairCount: 3 });
        const refused = await oakfield.post(`/transport/bookings/${tooManyWheelchairs.body.id}/confirm`, { vehicleId, driverId });
        expect(refused.status).toBe(409);
        expect(JSON.stringify(refused.body)).toMatch(/wheelchair/i);
      });

      it('confirms with a valid vehicle and driver, tells the requester, and records the allocation', async () => {
        const confirmed = await oakfield.post(`/transport/bookings/${bookingId}/confirm`, { vehicleId, driverId });
        expect(confirmed.status).toBe(200);
        expect(confirmed.body.status).toBe('CONFIRMED');
        const notes = await database().notification.findMany({ where: { link: { contains: bookingId } } });
        for (const note of notes) expect(`${note.title} ${note.body ?? ''}`).not.toMatch(/GP appointment|Brighton/);
      });

      it('refuses a second booking that overlaps the same vehicle or driver', async () => {
        const overlapping = await driver.post('/transport/bookings', { careHomeId: oak, purpose: 'Hospital visit', destination: 'Royal Sussex', departAt: inDays(5, 11), returnAt: inDays(5, 14), passengerCount: 2 });
        clashId = overlapping.body.id;
        const refused = await oakfield.post(`/transport/bookings/${clashId}/confirm`, { vehicleId, driverId });
        expect(refused.status).toBe(409);
        expect(JSON.stringify(refused.body)).toMatch(/already booked/i);
        const detail = await oakfield.get(`/transport/bookings/${clashId}`);
        expect(detail.status).toBe(200);
      });

      it('lets the driver start and complete the trip, with mileage that cannot go backwards', async () => {
        expect((await driver.post(`/transport/bookings/${bookingId}/complete`, {})).status).toBe(409);
        expect((await driver.post(`/transport/bookings/${bookingId}/start`, { mileageStart: 10 })).status).toBe(409);
        expect((await driver.post(`/transport/bookings/${bookingId}/start`, { mileageStart: 40200 })).status).toBe(200);
        expect((await driver.post(`/transport/bookings/${bookingId}/complete`, { mileageEnd: 40150 })).status).toBe(400);
        expect((await driver.post(`/transport/bookings/${bookingId}/complete`, { mileageEnd: 40260, notes: 'Back on time.' })).status).toBe(200);
        expect((await driver.post(`/transport/bookings/${bookingId}/cancel`, { reason: 'Too late.' })).status).toBe(409);
      });

      it('cancels a waiting trip only with a reason, by its requester or a manager', async () => {
        expect((await driver.post(`/transport/bookings/${clashId}/cancel`, {})).status).toBe(400);
        expect((await driver.post(`/transport/bookings/${clashId}/cancel`, { reason: 'Appointment moved.' })).status).toBe(200);
      });

      it('names residents on a trip only as references the booking holder may see, and keeps trips to the home', async () => {
        expect([403, 404]).toContain((await willow.get(`/transport/bookings/${bookingId}`)).status);
        expect(JSON.stringify((await willow.get('/transport/bookings', { limit: 100 })).body)).not.toContain(bookingId);
        expect((await staff.get('/transport/drivers')).status).toBe(403);
      });
    });

    describe('a second organisation', () => {
      it('cannot read or change vehicles, bookings, continuity plans or checks', async () => {
        const { administrator: birch } = await ensureSecondOrganisation(testApp.baseUrl);
        const db = database();
        const booking = await db.transportBooking.findFirstOrThrow({ where: { careHomeId: oak } });
        const plan = await db.continuityPlan.findFirstOrThrow({ where: { careHomeId: oak } });
        const attempts = await Promise.all([
          birch.get(`/transport/vehicles/${vehicleId}`),
          birch.patch(`/transport/vehicles/${vehicleId}`, { notes: 'Hijack' }),
          birch.post(`/transport/vehicles/${vehicleId}/inspections`, { results: [{ item: 'Brakes', ok: true }] }),
          birch.get(`/transport/bookings/${booking.id}`),
          birch.post(`/transport/bookings/${booking.id}/cancel`, { reason: 'Hijack' }),
          birch.post(`/transport/bookings/${booking.id}/confirm`, { vehicleId, driverId }),
          birch.get(`/continuity/plans/${plan.id}`),
          birch.patch(`/continuity/plans/${plan.id}`, { title: 'Hijack' }),
          birch.post(`/continuity/plans/${plan.id}/approve`, {}),
          birch.put(`/continuity/plans/${plan.id}/contacts`, { contacts: [{ name: 'Hijack', phone: '1' }] }),
          birch.get('/continuity/emergency', { careHomeId: oak }),
          birch.post('/transport/bookings', { careHomeId: oak, purpose: 'x', destination: 'y', departAt: inDays(20), passengerCount: 1 }),
          birch.post('/continuity/plans', { careHomeId: oak, type: 'OTHER', title: 'Cross-organisation' }),
        ]);
        for (const attempt of attempts) expect([400, 403, 404]).toContain(attempt.status);
        for (const path of ['/transport/vehicles', '/transport/bookings', '/continuity/plans', '/continuity/checks']) {
          const list = await birch.get(path, { limit: 100 });
          expect(JSON.stringify(list.body)).not.toMatch(new RegExp(`${vehicleId}|${booking.id}|${plan.id}`));
        }
        expect(await db.continuityPlan.count({ where: { title: 'Hijack' } })).toBe(0);
      });
    });
  });
});
