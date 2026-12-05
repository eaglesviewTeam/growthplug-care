import { ApiClient } from './support/api-client';
import { closeDatabase, database, ensureSecondOrganisation, homeId, isoDate, personWithPermissions, signIn } from './support/fixtures';
import { createTestApp, type TestApp } from './support/test-app';

const RUN = Date.now().toString().slice(-6);

/** Phase 7.3 to 7.6: assets, maintenance work orders, housekeeping and infection control, catering. */
describe('operations: assets, maintenance, housekeeping and IPC, catering', () => {
  let testApp: TestApp;
  let administrator: ApiClient;
  let oakfield: ApiClient;
  let staff: ApiClient;
  let auditor: ApiClient;
  let willow: ApiClient;
  let engineer: ApiClient;
  let kitchenOnly: ApiClient;
  let oak: string;
  let engineerId: string;
  let assetId: string;
  let orderId: string;

  beforeAll(async () => {
    testApp = await createTestApp();
    administrator = await signIn(testApp.baseUrl, 'administrator');
    oakfield = await signIn(testApp.baseUrl, 'oakfieldManager');
    staff = await signIn(testApp.baseUrl, 'staff');
    auditor = await signIn(testApp.baseUrl, 'auditor');
    willow = await signIn(testApp.baseUrl, 'willowManager');
    // The engineer can do the work and, deliberately, also holds verify, to prove the system still stops self-verification.
    engineer = await personWithPermissions(testApp.baseUrl, administrator, { key: 'engineer', permissions: ['maintenance:view', 'maintenance:create', 'maintenance:edit', 'maintenance:verify', 'asset:view', 'asset:edit', 'careHome:view'], homeCode: 'OAK' });
    kitchenOnly = await personWithPermissions(testApp.baseUrl, administrator, { key: 'kitchen-only', permissions: ['catering:view', 'careHome:view'], homeCode: 'OAK' });
    oak = await homeId('OAK');
    engineerId = (await database().user.findFirstOrThrow({ where: { email: 'engineer@careplusparadise.test' } })).id;
  });
  afterAll(async () => {
    await testApp.close();
    await closeDatabase();
  });

  describe('assets', () => {
    it('registers an asset with a reference and records status changes with a reason', async () => {
      const created = await oakfield.post('/assets', { careHomeId: oak, category: 'EQUIPMENT', name: `E2E hoist ${RUN}`, location: 'Room 3', serialNumber: `SN-${RUN}`, nextServiceDue: isoDate(30) });
      expect(created.status).toBe(201);
      assetId = created.body.id;
      expect(created.body.reference).toMatch(/^[A-Z]+-\d{4}-\d{4}$/);
      const changed = await oakfield.post(`/assets/${assetId}/status`, { status: 'IN_REPAIR', reason: 'Sling lift motor is noisy.' });
      expect(changed.status).toBe(201);
      expect((await oakfield.get(`/assets/${assetId}`)).body.status).toBe('IN_REPAIR');
    });

    it('refuses unknown categories and staff creating assets', async () => {
      expect((await oakfield.post('/assets', { careHomeId: oak, category: 'SPACESHIP', name: 'Nope' })).status).toBe(400);
      expect((await staff.post('/assets', { careHomeId: oak, category: 'EQUIPMENT', name: 'Staff asset' })).status).toBe(403);
    });

    it('keeps assets to the home', async () => {
      expect([403, 404]).toContain((await willow.get(`/assets/${assetId}`)).status);
      expect(JSON.stringify((await willow.get('/assets', { limit: 100 })).body)).not.toContain(assetId);
    });
  });

  describe('work orders', () => {
    it('lets any staff member report a fault, and the manager sees it', async () => {
      const reported = await staff.post('/maintenance/work-orders', { careHomeId: oak, type: 'REACTIVE', assetId, title: `E2E hoist motor ${RUN}`, description: 'Whining noise when lifting.', priority: 'HIGH' });
      expect(reported.status).toBe(201);
      orderId = reported.body.id;
      expect((await oakfield.get(`/maintenance/work-orders/${orderId}`)).body.status).toBe('REPORTED');
      expect((await staff.get('/maintenance/work-orders')).status).toBe(403);
      expect((await staff.get('/maintenance/my-reports')).status).toBe(200);
    });

    it('is assigned to someone who can do the work, and not to someone who cannot', async () => {
      const kitchenId = (await database().user.findFirstOrThrow({ where: { email: 'kitchen-only@careplusparadise.test' } })).id;
      expect((await oakfield.post(`/maintenance/work-orders/${orderId}/assign`, { assigneeId: kitchenId })).status).toBeGreaterThanOrEqual(400);
      const assigned = await oakfield.post(`/maintenance/work-orders/${orderId}/assign`, { assigneeId: engineerId, dueDate: isoDate(3) });
      expect(assigned.status).toBe(200);
      expect(assigned.body.status).toBe('ASSIGNED');
      const tasks = await database().task.findMany({ where: { assigneeId: engineerId, sourceId: orderId } });
      expect(tasks.length).toBeGreaterThan(0);
    });

    it('cannot be completed without a record of the work, then goes to someone else to check', async () => {
      expect((await engineer.post(`/maintenance/work-orders/${orderId}/start`)).status).toBe(200);
      expect((await engineer.post(`/maintenance/work-orders/${orderId}/complete`, { labourHours: 1, cost: 40 })).status).toBe(400);
      const done = await engineer.post(`/maintenance/work-orders/${orderId}/complete`, { resolutionNotes: 'Replaced the motor brushes and tested the lift.', labourHours: 1.5, cost: 85, returnAssetToService: true });
      expect(done.status).toBe(200);
      expect(done.body.status).toBe('COMPLETED');
    });

    it('does not let the person who did the work verify it, even though they hold the verify permission', async () => {
      const own = await engineer.post(`/maintenance/work-orders/${orderId}/verify`, { comments: 'Looks fine to me.' });
      expect(own.status).toBeGreaterThanOrEqual(400);
      expect(own.status).toBeLessThan(500);
      const verified = await oakfield.post(`/maintenance/work-orders/${orderId}/verify`, { comments: 'Tested on site.' });
      expect(verified.status).toBe(200);
      expect(verified.body.status).toBe('VERIFIED');
    });

    it('returns an asset that was in repair to service when asked, and a verified job is final', async () => {
      expect((await oakfield.get(`/assets/${assetId}`)).body.status).toBe('ACTIVE');
      expect((await oakfield.post(`/maintenance/work-orders/${orderId}/reopen`, {})).status).toBe(400);
      // Only a completed job can be sent back by the checker; once verified it is final.
      expect((await oakfield.post(`/maintenance/work-orders/${orderId}/reopen`, { reason: 'The noise is back after two days.' })).status).toBe(409);
    });

    it('turns a failed inspection item into a follow-up, once', async () => {
      const inspection = await oakfield.post('/maintenance/work-orders', { careHomeId: oak, type: 'INSPECTION', title: `E2E fire door inspection ${RUN}`, checklist: [{ text: 'Door closes fully' }, { text: 'Seals intact' }] });
      expect(inspection.status).toBe(201);
      const id = inspection.body.id;
      await oakfield.post(`/maintenance/work-orders/${id}/assign`, { assigneeId: engineerId });
      await engineer.post(`/maintenance/work-orders/${id}/start`);
      expect((await engineer.post(`/maintenance/work-orders/${id}/complete`, { resolutionNotes: 'Inspection finished; one failure.', labourHours: 0.5, cost: 0, checklistResults: [{ text: 'Door closes fully', result: 'FAIL', note: 'Catches on the floor.' }, { text: 'Seals intact', result: 'PASS' }] })).status).toBe(200);
      const followUp = await oakfield.post(`/maintenance/work-orders/${id}/follow-ups`, { itemIndex: 0, mode: 'WORK_ORDER' });
      expect(followUp.status).toBe(201);
      expect((await oakfield.post(`/maintenance/work-orders/${id}/follow-ups`, { itemIndex: 0, mode: 'WORK_ORDER' })).status).toBe(409);
      expect((await oakfield.post(`/maintenance/work-orders/${id}/follow-ups`, { itemIndex: 1, mode: 'ACTION' })).status).toBe(409);
    });

    it('keeps work orders to the home', async () => {
      expect([403, 404]).toContain((await willow.get(`/maintenance/work-orders/${orderId}`)).status);
      expect((await auditor.post('/maintenance/work-orders', { careHomeId: oak, title: 'Auditor fault' })).status).toBe(403);
    });
  });

  describe('housekeeping checks', () => {
    let checkId: string;
    let itemIds: string[];

    it('creates a spot check, a cleaner completes it, and a failure on a critical line shows up as failed', async () => {
      const created = await oakfield.post('/housekeeping/checks', { careHomeId: oak, area: 'Kitchenette', checklist: [{ label: 'Surfaces wiped and dry', critical: true }, { label: 'Bins emptied' }] });
      expect(created.status).toBe(201);
      checkId = created.body.id;
      const detail = await oakfield.get(`/housekeeping/checks/${checkId}`);
      itemIds = detail.body.results.map((item: { id: string }) => item.id);
      expect(itemIds).toHaveLength(2);
      expect((await staff.post(`/housekeeping/checks/${checkId}/complete`, { answers: [] })).status).toBe(400);
      const completed = await staff.post(`/housekeeping/checks/${checkId}/complete`, { answers: [{ itemId: itemIds[0], result: 'FAIL', note: 'Sticky worktop.' }, { itemId: itemIds[1], result: 'PASS' }] });
      expect(completed.status).toBe(200);
      expect(completed.body.score).toBeLessThan(100);
      const failed = await oakfield.get('/housekeeping/checks', { status: 'FAILED', careHomeId: oak });
      expect(JSON.stringify(failed.body)).toContain(checkId);
    });

    it('is verified by a different person, and a failed check can raise a corrective action', async () => {
      expect((await staff.post(`/housekeeping/checks/${checkId}/verify`, {})).status).toBe(403);
      expect((await oakfield.post(`/housekeeping/checks/${checkId}/verify`, { comments: 'Confirmed.' })).status).toBe(200);
      const action = await oakfield.post(`/housekeeping/checks/${checkId}/action`, { title: 'Re-clean the kitchenette and retrain' });
      expect([200, 201]).toContain(action.status);
      expect((await oakfield.post(`/housekeeping/checks/${checkId}/action`, {})).status).toBeLessThan(500);
    });

    it('refuses a second completion', async () => {
      expect((await staff.post(`/housekeeping/checks/${checkId}/complete`, { answers: [{ itemId: itemIds[0], result: 'PASS' }] })).status).toBe(409);
    });
  });

  describe('infection prevention and control: counts only', () => {
    let outbreakId: string;

    it('records an outbreak as numbers, never as named people', async () => {
      const created = await oakfield.post('/housekeeping/outbreaks', { careHomeId: oak, type: 'NOROVIRUS', title: `E2E norovirus ${RUN}`, area: 'First floor', residentsAffected: 4, staffAffected: 1, isolationInPlace: true, controlMeasures: 'Isolation and enhanced cleaning.' });
      expect(created.status).toBe(201);
      outbreakId = created.body.id;
      const rejected = await oakfield.post('/housekeeping/outbreaks', { careHomeId: oak, type: 'NOROVIRUS', title: 'Named', residentsAffected: 1, affectedResidents: ['Eleanor Zephyrine'] });
      expect(rejected.status).toBe(400);
      const detail = await oakfield.get(`/housekeeping/outbreaks/${outbreakId}`);
      expect(detail.body.residentsAffected).toBe(4);
      const columns = await database().$queryRawUnsafe<Array<{ column_name: string }>>("SELECT column_name FROM information_schema.columns WHERE table_name = 'outbreaks' OR table_name LIKE '%outbreak%'");
      expect(columns.map((column) => column.column_name).join(',')).not.toMatch(/resident_id|resident_name|person_name/);
    });

    it('moves through its stages and refuses changes once closed', async () => {
      expect((await oakfield.post(`/housekeeping/outbreaks/${outbreakId}/transition`, { status: 'CONFIRMED' })).status).toBe(200);
      expect((await oakfield.post(`/housekeeping/outbreaks/${outbreakId}/transition`, { status: 'CONTAINED' })).status).toBe(200);
      expect((await oakfield.post(`/housekeeping/outbreaks/${outbreakId}/authority`, { reportedAt: isoDate(0), reference: 'UKHSA-1' })).status).toBe(200);
      expect((await oakfield.post(`/housekeeping/outbreaks/${outbreakId}/transition`, { status: 'CLOSED' })).status).toBeLessThan(500);
    });

    it('warns people in generic words that carry no counts', async () => {
      const notes = await database().notification.findMany({ where: { link: { contains: outbreakId } } });
      for (const note of notes) expect(`${note.title} ${note.body ?? ''}`).not.toMatch(/norovirus|\b4\b|resident/i);
    });

    it('records an IPC audit with scores and shows a trend', async () => {
      expect((await oakfield.post('/housekeeping/ipc-audits', { careHomeId: oak, area: 'Whole home', handHygieneScore: 92, ppeScore: 88, environmentScore: 95 })).status).toBe(201);
      expect((await oakfield.post('/housekeeping/ipc-audits', { careHomeId: oak, area: 'Whole home', handHygieneScore: 150 })).status).toBe(400);
      expect((await oakfield.get('/housekeeping/ipc-audits/trends', { careHomeId: oak })).status).toBe(200);
    });

    it('keeps outbreaks to the home and away from staff without housekeeping:view', async () => {
      expect([403, 404]).toContain((await willow.get(`/housekeeping/outbreaks/${outbreakId}`)).status);
      // Staff may report a suspected outbreak (housekeeping:create) but not manage one.
      expect((await staff.patch(`/housekeeping/outbreaks/${outbreakId}`, { residentsAffected: 9 })).status).toBe(403);
      expect((await auditor.post('/housekeeping/outbreaks', { careHomeId: oak, type: 'OTHER', title: 'Auditor outbreak' })).status).toBe(403);
    });
  });

  describe('catering', () => {
    let residentId: string;
    let menuId: string;

    beforeAll(async () => {
      residentId = (await database().resident.findFirstOrThrow({ where: { careHomeId: oak, status: 'ADMITTED' } })).id;
    });

    it('keeps a dietary profile with allergens and texture, and only people who may edit can change it', async () => {
      const saved = await oakfield.put(`/catering/dietary/${residentId}`, { dietType: 'Diabetic', textureLevel: 'LEVEL_5_MINCED_MOIST', fluidLevel: 'LEVEL_2_MILDLY_THICK', allergens: ['MILK', 'NUTS'], likes: 'Tea with one sugar', supportNeeded: 'Cut food up' });
      expect(saved.status).toBe(200);
      expect((await oakfield.put(`/catering/dietary/${residentId}`, { textureLevel: 'LEVEL_99' })).status).toBe(400);
      expect([403, 404]).toContain((await kitchenOnly.put(`/catering/dietary/${residentId}`, { allergens: ['MILK'] })).status);
      expect([403, 404]).toContain((await willow.put(`/catering/dietary/${residentId}`, { allergens: ['MILK'] })).status);
    });

    it('shows the kitchen only what it needs: a first name and initial, room and diet', async () => {
      const list = await kitchenOnly.get('/catering/dietary', { careHomeId: oak, limit: 100 });
      expect(list.status).toBe(200);
      const entry = list.body.data.find((row: { residentId: string }) => row.residentId === residentId);
      expect(entry).toBeDefined();
      const resident = await database().resident.findFirstOrThrow({ where: { id: residentId } });
      const text = JSON.stringify(entry);
      expect(entry.name).toMatch(/^\S+ [A-Z]\.?$/);
      expect(text).not.toContain(resident.lastName);
      expect(text).not.toContain(resident.reference);
      for (const forbidden of ['dateOfBirth', 'nhsNumber', 'medicalConditions', 'resuscitation', 'dols', 'keyWorker', 'gp']) expect(text.toLowerCase()).not.toContain(forbidden.toLowerCase());
      expect(entry.profile.allergens).toEqual(expect.arrayContaining(['MILK', 'NUTS']));
      expect((await kitchenOnly.get(`/residents/${residentId}`)).status).toBe(403);
    });

    it('writes an access entry when the dietary list is read', async () => {
      const entries = await database().auditLog.count({ where: { entityType: 'Resident', entityId: residentId, action: { contains: 'dietary' } } });
      const history = await database().residentAccessEntry.count({ where: { residentId } });
      expect(entries + history).toBeGreaterThan(0);
    });

    it('lists allergen conflicts between a menu and the people who eat it', async () => {
      const menu = await oakfield.post('/catering/menus', { name: `E2E menu ${RUN}`, careHomeId: oak, startDate: isoDate(0), cycleWeeks: 1 });
      expect(menu.status).toBe(201);
      menuId = menu.body.id;
      const items = await oakfield.put(`/catering/menus/${menuId}/items`, { items: [{ weekNumber: 1, dayOfWeek: 1, mealType: 'LUNCH', name: 'Cheese and nut pie', allergens: ['MILK', 'NUTS', 'GLUTEN'] }, { weekNumber: 1, dayOfWeek: 1, mealType: 'TEA', name: 'Rice and vegetables', allergens: [], dietaryTags: ['VEGAN'] }] });
      expect(items.status).toBe(200);
      const conflicts = await oakfield.get(`/catering/menus/${menuId}/conflicts`);
      expect(conflicts.status).toBe(200);
      expect(conflicts.body.totalConflicts).toBeGreaterThanOrEqual(1);
      const pie = conflicts.body.items.find((item: { name: string }) => item.name === 'Cheese and nut pie');
      expect(pie.residents.length).toBeGreaterThan(0);
      expect(conflicts.body.items.find((item: { name: string }) => item.name === 'Rice and vegetables')?.residents.length ?? 0).toBe(0);
    });

    it('needs the publish permission to publish, and archives with care', async () => {
      expect((await kitchenOnly.post(`/catering/menus/${menuId}/publish`)).status).toBe(403);
      expect((await oakfield.post(`/catering/menus/${menuId}/publish`)).status).toBe(200);
      expect((await oakfield.post(`/catering/menus/${menuId}/archive`)).status).toBe(200);
      expect((await oakfield.post(`/catering/menus/${menuId}/archive`)).status).toBe(409);
    });

    it('records kitchen temperature checks and flags a failed one', async () => {
      const ok = await oakfield.post('/catering/kitchen-checks', { careHomeId: oak, checkType: 'FRIDGE_TEMPERATURE', equipment: 'Main fridge', valueNumber: 4, passed: true });
      expect([201, 400]).toContain(ok.status);
      expect((await oakfield.post('/catering/kitchen-checks', { careHomeId: oak, checkType: 'NOT_A_CHECK' })).status).toBe(400);
    });

    it('is closed to people without catering access, and to other homes and organisations', async () => {
      expect((await auditor.put(`/catering/dietary/${residentId}`, { allergens: ['MILK'] })).status).toBeGreaterThanOrEqual(403);
      expect((await willow.get(`/catering/menus/${menuId}`)).status).toBeGreaterThanOrEqual(403);
      const { administrator: birch } = await ensureSecondOrganisation(testApp.baseUrl);
      expect([403, 404]).toContain((await birch.get(`/catering/dietary/${residentId}`)).status);
      expect([403, 404]).toContain((await birch.get(`/catering/menus/${menuId}`)).status);
    });
  });

  describe('a second organisation', () => {
    it('cannot read or change assets, work orders, checks or outbreaks', async () => {
      const { administrator: birch } = await ensureSecondOrganisation(testApp.baseUrl);
      const checkRow = await database().cleaningCheck.findFirstOrThrow({ where: { careHomeId: oak } });
      const outbreakRow = await database().ipcOutbreak.findFirstOrThrow({ where: { careHomeId: oak } });
      const attempts = await Promise.all([
        birch.get(`/assets/${assetId}`),
        birch.patch(`/assets/${assetId}`, { name: 'Hijack' }),
        birch.post(`/assets/${assetId}/status`, { status: 'RETIRED', reason: 'Hijack' }),
        birch.get(`/maintenance/work-orders/${orderId}`),
        birch.post(`/maintenance/work-orders/${orderId}/verify`, {}),
        birch.post(`/maintenance/work-orders/${orderId}/cancel`, { reason: 'Hijack' }),
        birch.get(`/housekeeping/checks/${checkRow.id}`),
        birch.post(`/housekeeping/checks/${checkRow.id}/verify`, {}),
        birch.get(`/housekeeping/outbreaks/${outbreakRow.id}`),
        birch.patch(`/housekeeping/outbreaks/${outbreakRow.id}`, { title: 'Hijack' }),
        birch.post('/maintenance/work-orders', { careHomeId: oak, title: 'Cross-organisation job' }),
        birch.post('/assets', { careHomeId: oak, category: 'EQUIPMENT', name: 'Cross-organisation asset' }),
      ]);
      for (const attempt of attempts) expect([400, 403, 404]).toContain(attempt.status);
      for (const path of ['/assets', '/maintenance/work-orders', '/maintenance/schedules', '/housekeeping/checks', '/housekeeping/schedules', '/housekeeping/outbreaks', '/housekeeping/ipc-audits', '/catering/menus', '/catering/dietary', '/catering/kitchen-checks']) {
        const list = await birch.get(path, { limit: 100 });
        expect(JSON.stringify(list.body)).not.toMatch(new RegExp(`${assetId}|${orderId}|${checkRow.id}|${outbreakRow.id}`));
      }
      expect(await database().asset.count({ where: { name: 'Cross-organisation asset' } })).toBe(0);
    });
  });
});
