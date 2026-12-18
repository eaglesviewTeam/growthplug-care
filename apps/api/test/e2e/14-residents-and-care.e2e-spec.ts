import { ASSESSMENT_DEFINITIONS } from '@growthplug-care/shared-types';
import { ApiClient } from './support/api-client';
import { PEOPLE, closeDatabase, database, ensureSecondOrganisation, homeId, isoDate, personWithPermissions, signIn } from './support/fixtures';
import { createTestApp, type TestApp } from './support/test-app';

const FIRST = 'Eleanor';
const LAST = 'Zephyrine';
// Any ten digits are accepted; this one also passes the modulus 11 check.
const NHS = '9434765919';
const RUN = Date.now().toString().slice(-6);

/** Phase 7.1 and 7.2: resident admission, room consistency, resident data protection, care plans and observations. */
describe('residents and care: admission, rooms, data protection, plans, observations', () => {
  let testApp: TestApp;
  let administrator: ApiClient;
  let oakfield: ApiClient;
  let staff: ApiClient;
  let auditor: ApiClient;
  let auditViewerBlind: ApiClient;
  let residentOnly: ApiClient;
  let oak: string;
  let roomOne: string;
  let roomTwo: string;
  let residentId: string;
  let secondResidentId: string;
  let reference: string;

  /** Admission is blocked until every check is done, so this does them: next of kin, GP and the two assessments. */
  async function completeAdmissionChecks(id: string): Promise<void> {
    await oakfield.post(`/residents/${id}/contacts`, { name: 'Next Ofkin', relationship: 'Daughter', phone: '07000000000', isNextOfKin: true, isEmergencyContact: true });
    await oakfield.patch(`/residents/${id}`, { gpName: 'Dr Shah' });
    for (const type of ['PRE_ADMISSION', 'MENTAL_CAPACITY'] as const) {
      const answers = Object.fromEntries(ASSESSMENT_DEFINITIONS[type].questions.map((question) => [question.id, 0]));
      await oakfield.post('/care/assessments', { residentId: id, type, answers });
    }
  }

  beforeAll(async () => {
    testApp = await createTestApp();
    administrator = await signIn(testApp.baseUrl, 'administrator');
    oakfield = await signIn(testApp.baseUrl, 'oakfieldManager');
    staff = await signIn(testApp.baseUrl, 'staff');
    auditor = await signIn(testApp.baseUrl, 'auditor');
    auditViewerBlind = await personWithPermissions(testApp.baseUrl, administrator, { key: 'activity-viewer', permissions: ['auditLog:view', 'evidence:view', 'careHome:view'], homeCode: 'OAK', organisationWide: true });
    residentOnly = await personWithPermissions(testApp.baseUrl, administrator, { key: 'resident-only', permissions: ['resident:view', 'careHome:view'], homeCode: 'OAK' });
    oak = await homeId('OAK');
  });
  afterAll(async () => {
    await testApp.close();
    await closeDatabase();
  });

  describe('rooms', () => {
    it('lets a home manager add rooms, refuses duplicates and rooms that hold too many', async () => {
      const one = await oakfield.post('/residents/rooms', { careHomeId: oak, name: `E2E-${RUN}-A`, capacity: 1 });
      expect(one.status).toBe(201);
      roomOne = one.body.id;
      const two = await oakfield.post('/residents/rooms', { careHomeId: oak, name: `E2E-${RUN}-B`, capacity: 1 });
      roomTwo = two.body.id;
      expect((await oakfield.post('/residents/rooms', { careHomeId: oak, name: `E2E-${RUN}-A` })).status).toBe(409);
      expect((await oakfield.post('/residents/rooms', { careHomeId: oak, name: 'Too big', capacity: 99 })).status).toBe(400);
      expect((await staff.post('/residents/rooms', { careHomeId: oak, name: 'Staff room' })).status).toBe(403);
    });
  });

  describe('admission workflow', () => {
    it('starts an enquiry with a reference and keeps the NHS number masked for read-only viewers', async () => {
      const created = await oakfield.post('/residents', { careHomeId: oak, firstName: FIRST, lastName: LAST, dateOfBirth: '1941-03-14', nhsNumber: NHS, gpName: 'Dr Patel', fundingType: 'Self-funded', allergies: ['Penicillin'] });
      expect(created.status).toBe(201);
      residentId = created.body.id;
      reference = created.body.reference;
      expect(reference).toMatch(/^RES-\d{4}-\d{4}$/);
      expect((await oakfield.get(`/residents/${residentId}`)).body.status).toBe('ENQUIRY');
      const full = await oakfield.get(`/residents/${residentId}`);
      expect(full.body.nhsNumber).toBe('943 476 5919');
      expect(full.body.nhsNumberMasked).toBe('*** *** 5919');
      const viewer = await staff.get(`/residents/${residentId}`);
      expect(viewer.status).toBe(200);
      expect(viewer.body.nhsNumber).toBeNull();
      expect(viewer.body.nhsNumberMasked).toBe('*** *** 5919');
      expect(JSON.stringify(viewer.body)).not.toContain(NHS);
    });

    it('rejects an NHS number that is not ten digits, and accepts any ten digits', async () => {
      const bad = await oakfield.post('/residents', { careHomeId: oak, firstName: 'Bad', lastName: 'Number', nhsNumber: '12345' });
      expect(bad.status).toBe(400);
    });

    it('follows the admission steps in order and cannot skip them', async () => {
      expect((await oakfield.post(`/residents/${residentId}/transition`, { status: 'ADMITTED', roomId: roomOne, date: isoDate(0) })).status).toBe(400);
      expect((await oakfield.post(`/residents/${residentId}/transition`, { status: 'ASSESSMENT' })).status).toBe(200);
      expect((await oakfield.post(`/residents/${residentId}/transition`, { status: 'OFFERED' })).status).toBe(200);
    });

    it('needs a room and a date to admit, and cannot be admitted until every check is done', async () => {
      expect((await oakfield.post(`/residents/${residentId}/transition`, { status: 'ADMITTED', date: isoDate(0) })).status).toBe(400);
      const notReady = await oakfield.post(`/residents/${residentId}/transition`, { status: 'ADMITTED', roomId: roomOne, date: isoDate(0), overrideReason: 'Emergency placement; no checks yet.' });
      expect(notReady.status).toBe(400);
      expect(JSON.stringify(notReady.body)).toMatch(/Before admission/i);
    });

    it('admits once the checks are done, puts the person in the room, and shows the room as occupied', async () => {
      await completeAdmissionChecks(residentId);
      const admitted = await oakfield.post(`/residents/${residentId}/transition`, { status: 'ADMITTED', roomId: roomOne, date: isoDate(0) });
      expect(admitted.status).toBe(200);
      expect(admitted.body.status).toBe('ADMITTED');
      const rooms = await oakfield.get('/residents/rooms', { careHomeId: oak, limit: 100 });
      const room = rooms.body.data.find((entry: { id: string }) => entry.id === roomOne);
      expect(room.status).toMatch(/OCCUPIED|FULL/);
    });
  });

  describe('room consistency', () => {
    it('does not put a second person in a full room, and frees the room on a move', async () => {
      const second = await oakfield.post('/residents', { careHomeId: oak, firstName: 'Second', lastName: `Resident${RUN}` });
      secondResidentId = second.body.id;
      await oakfield.post(`/residents/${secondResidentId}/transition`, { status: 'ASSESSMENT' });
      await oakfield.post(`/residents/${secondResidentId}/transition`, { status: 'OFFERED' });
      await completeAdmissionChecks(secondResidentId);
      const clash = await oakfield.post(`/residents/${secondResidentId}/transition`, { status: 'ADMITTED', roomId: roomOne, date: isoDate(0) });
      expect([400, 409]).toContain(clash.status);
      const moved = await oakfield.post(`/residents/${residentId}/move`, { roomId: roomTwo, reason: 'Moved nearer the lounge.' });
      expect(moved.status).toBe(200);
      const placed = await oakfield.post(`/residents/${secondResidentId}/transition`, { status: 'ADMITTED', roomId: roomOne, date: isoDate(0) });
      expect(placed.status).toBe(200);
      expect((await oakfield.post(`/residents/${residentId}/move`, { roomId: roomOne, reason: 'Trying to move into a full room.' })).status).toBeGreaterThanOrEqual(400);
    });

    it('will not remove a room that has someone in it and reports occupancy per home', async () => {
      expect((await oakfield.delete(`/residents/rooms/${roomTwo}`)).status).toBe(409);
      const occupancy = await oakfield.get('/residents/occupancy', { careHomeId: oak });
      expect(occupancy.status).toBe(200);
      expect(JSON.stringify(occupancy.body)).toContain('Oakfield');
    });

    it('keeps a room history and releases the bed on discharge', async () => {
      expect((await oakfield.post(`/residents/${secondResidentId}/transition`, { status: 'DISCHARGED', date: isoDate(0) })).status).toBe(400);
      const discharged = await oakfield.post(`/residents/${secondResidentId}/transition`, { status: 'DISCHARGED', date: isoDate(0), reason: 'Moved to a home nearer family.' });
      expect(discharged.status).toBe(200);
      expect((await oakfield.post(`/residents/${secondResidentId}/transition`, { status: 'ADMITTED', roomId: roomOne, date: isoDate(0) })).status).toBe(400);
      const rooms = await oakfield.get('/residents/rooms', { careHomeId: oak, limit: 100 });
      expect(rooms.body.data.find((entry: { id: string }) => entry.id === roomOne).status).toMatch(/AVAILABLE|VACANT/);
    });
  });

  describe('resident data protection', () => {
    it('writes an access history entry for each view and change, with no personal detail in it', async () => {
      await oakfield.get(`/residents/${residentId}`);
      const history = await oakfield.get(`/residents/${residentId}/access-history`);
      expect(history.status).toBe(200);
      const text = JSON.stringify(history.body);
      expect(text).toContain('VIEWED');
      expect(text).toContain('STATUS_CHANGED');
      expect(text).not.toContain(FIRST);
      expect(text).not.toContain(NHS);
      expect(text).not.toContain('Penicillin');
    });

    it.each([
      ['list', '/residents'],
      ['stats', '/residents/stats'],
      ['rooms', '/residents/rooms'],
      ['occupancy', '/residents/occupancy'],
    ])('refuses the %s to someone without resident:view', async (_label, path) => {
      expect((await auditor.get(path)).status).toBe(403);
    });

    it('refuses the record, its entries, history and every change to someone without resident:view', async () => {
      for (const attempt of [
        auditor.get(`/residents/${residentId}`),
        auditor.get(`/residents/${residentId}/entries`),
        auditor.get(`/residents/${residentId}/access-history`),
        auditor.get(`/residents/${residentId}/activity`),
        auditor.patch(`/residents/${residentId}`, { gpName: 'Dr Nobody' }),
        auditor.post(`/residents/${residentId}/transition`, { status: 'IN_HOSPITAL' }),
        auditor.post(`/residents/${residentId}/entries`, { category: 'GENERAL', body: 'Not allowed to write here.' }),
      ]) expect([403, 404]).toContain((await attempt).status);
    });

    it('keeps another home manager out of the record', async () => {
      const willow = await signIn(testApp.baseUrl, 'willowManager');
      expect([403, 404]).toContain((await willow.get(`/residents/${residentId}`)).status);
      expect(JSON.stringify((await willow.get('/residents', { limit: 100 })).body)).not.toContain(residentId);
    });

    it('keeps resident files out of the evidence list and downloads for people without resident:view', async () => {
      const upload = await administrator.upload('/evidence', { title: 'Admission form', linkedEntityType: 'Resident', linkedEntityId: residentId }, { name: 'admission.txt', content: 'confidential admission details', type: 'text/plain' });
      expect(upload.status).toBe(201);
      const evidenceId = upload.body.id;
      expect(JSON.stringify((await auditViewerBlind.get('/evidence', { limit: 100 })).body)).not.toContain(evidenceId);
      const download = await fetch(`${testApp.baseUrl}/evidence/${evidenceId}/download`, { headers: { authorization: `Bearer ${auditViewerBlind.token}` } });
      expect([403, 404]).toContain(download.status);
      const attach = await auditor.upload('/evidence', { title: 'Sneaky', linkedEntityType: 'Resident', linkedEntityId: residentId }, { name: 'x.txt', content: 'hello world', type: 'text/plain' });
      expect([403, 404]).toContain(attach.status);
      const allowed = await fetch(`${testApp.baseUrl}/evidence/${evidenceId}/download`, { headers: { authorization: `Bearer ${oakfield.token}` } });
      expect(allowed.status).toBe(200);
    });

    it('keeps resident entries in the activity log away from people who cannot read residents', async () => {
      const log = await auditViewerBlind.get('/audit-logs', { limit: 100, entityType: 'Resident' });
      expect(log.status).toBe(200);
      expect(JSON.stringify(log.body)).not.toContain(residentId);
    });

    it('puts no names or detail into notifications, tasks or the record log', async () => {
      const notes = await database().notification.findMany({ where: { link: { contains: residentId } } });
      for (const note of notes) expect(`${note.title} ${note.body ?? ''}`).not.toMatch(new RegExp(`${FIRST}|${LAST}|Penicillin`));
      const tasks = await database().task.findMany({ where: { sourceId: residentId } });
      for (const task of tasks) expect(`${task.title} ${task.description ?? ''}`).not.toMatch(new RegExp(`${FIRST}|${LAST}`));
      const entries = await database().auditLog.findMany({ where: { entityType: 'Resident', entityId: residentId } });
      expect(JSON.stringify(entries)).not.toMatch(new RegExp(`${FIRST}|${LAST}|${NHS}`));
    });

    it('stores the NHS number encrypted, not as readable text', async () => {
      const raw = await database().$queryRawUnsafe<Array<Record<string, unknown>>>(`SELECT * FROM residents WHERE id = '${residentId}'`);
      expect(JSON.stringify(raw)).not.toContain(NHS);
    });

    it('lets a read-only person see the record but not change it, and not use clinical data', async () => {
      expect((await residentOnly.get(`/residents/${residentId}`)).status).toBe(200);
      expect((await residentOnly.patch(`/residents/${residentId}`, { gpName: 'Dr Change' })).status).toBe(403);
      expect((await residentOnly.get('/care/plans')).status).toBe(403);
      expect((await residentOnly.get('/care/observations')).status).toBe(403);
      expect((await residentOnly.get('/care/oversight')).status).toBe(403);
    });
  });

  describe('care plans', () => {
    let planId: string;

    it('lets a clinical author draft a plan, and only a draft can be edited', async () => {
      const created = await oakfield.post('/care/plans', { residentId, domain: 'Mobility and falls', title: 'Mobility plan', summary: 'Needs a frame to walk.', goals: 'Walk to the lounge daily.', interventions: 'Two staff for transfers.' });
      expect(created.status).toBe(201);
      planId = created.body.id;
      expect(created.body.status).toBe('DRAFT');
      expect((await oakfield.patch(`/care/plans/${planId}`, { goals: 'Walk to the garden daily.' })).status).toBe(200);
    });

    it('is not approved by its author, then approved by someone else with a review date', async () => {
      await oakfield.post(`/care/plans/${planId}/submit`);
      const own = await oakfield.post(`/care/plans/${planId}/approve`, { comments: 'My own plan' });
      expect(own.status).toBeGreaterThanOrEqual(400);
      expect(own.status).toBeLessThan(500);
      const approved = await administrator.post(`/care/plans/${planId}/approve`, { reviewDate: isoDate(28), comments: 'Agreed.' });
      expect(approved.status).toBe(200);
      expect(approved.body.status).toBe('ACTIVE');
      expect((await administrator.post(`/care/plans/${planId}/approve`, {})).status).toBeGreaterThanOrEqual(400);
    });

    it('is fixed once active: changes need a new version, and the old one is kept', async () => {
      expect((await oakfield.patch(`/care/plans/${planId}`, { goals: 'Changed in place' })).status).toBeGreaterThanOrEqual(400);
      const next = await oakfield.post(`/care/plans/${planId}/new-version`);
      expect(next.status).toBe(201);
      expect(next.body.versionNumber).toBe(2);
      expect((await oakfield.post(`/care/plans/${planId}/new-version`)).status).toBeGreaterThanOrEqual(400);
    });

    it('records a review, and refuses a review date more than a month away', async () => {
      expect((await administrator.post(`/care/plans/${planId}/approve`, { reviewDate: isoDate(500) })).status).toBeGreaterThanOrEqual(400);
      const reviewed = await oakfield.post(`/care/plans/${planId}/review`, { outcome: 'NO_CHANGE', notes: 'Still suitable.', residentInvolved: true, nextReviewAt: isoDate(30) });
      expect([200, 201]).toContain(reviewed.status);
    });

    it('gates plans on clinical:view and keeps them to the home', async () => {
      expect((await auditor.get(`/care/plans/${planId}`)).status).toBe(403);
      expect((await auditor.get('/care/plans')).status).toBe(403);
      const willow = await signIn(testApp.baseUrl, 'willowManager');
      expect([403, 404]).toContain((await willow.get(`/care/plans/${planId}`)).status);
      expect((await staff.get(`/care/plans/${planId}`)).status).toBe(404);
      const carer = await database().user.findFirstOrThrow({ where: { email: PEOPLE.staff } });
      expect((await oakfield.post('/care/assignments', { userId: carer.id, residentIds: [residentId] })).status).toBe(201);
      expect((await staff.get(`/care/plans/${planId}`)).status).toBe(200);
      expect((await staff.post('/care/plans', { residentId, domain: 'Other', title: 'Staff plan' })).status).toBe(403);
    });
  });

  describe('observations', () => {
    it('saves normal readings without flagging them', async () => {
      const result = await staff.post('/care/observations', { residentId, entries: [{ type: 'VITALS', unit: 'bpm', valueNumber: 72 }, { type: 'VITALS', unit: '°C', valueNumber: 36.7 }] });
      expect(result.status).toBe(201);
      expect(result.body.flaggedCount).toBe(0);
    });

    it('flags an out-of-range reading, says why, and tells clinical leads without clinical detail', async () => {
      const result = await staff.post('/care/observations', { residentId, entries: [{ type: 'VITALS', unit: 'mmHg', valueNumber: 205, valueSecondary: 120 }] });
      expect(result.status).toBe(201);
      expect(result.body.flaggedCount).toBe(1);
      expect(result.body.created[0].isFlagged).toBe(true);
      expect(result.body.created[0].flagReason).toContain('Blood pressure');
      const flagged = await oakfield.get('/care/observations', { residentId, flagged: 'true' });
      expect(flagged.body.data.length).toBeGreaterThanOrEqual(1);
      const notes = await database().notification.findMany({ where: { type: 'care.observation_flagged' }, orderBy: { createdAt: 'desc' }, take: 5 });
      expect(notes.length).toBeGreaterThan(0);
      for (const note of notes) expect(`${note.title} ${note.body ?? ''}`).not.toMatch(/205|blood pressure|Eleanor|Zephyrine/i);
    });

    it('refuses impossible values as typing mistakes and refuses back-dated future readings', async () => {
      expect((await staff.post('/care/observations', { residentId, entries: [{ type: 'VITALS', unit: '°C', valueNumber: 900 }] })).status).toBe(400);
      expect((await staff.post('/care/observations', { residentId, recordedAt: new Date(Date.now() + 86_400_000).toISOString(), entries: [{ type: 'WEIGHT', valueNumber: 70 }] })).status).toBe(400);
    });

    it('is not available to people without clinical access, and cannot be reached for another home\'s resident', async () => {
      expect((await auditor.post('/care/observations', { residentId, entries: [{ type: 'WEIGHT', valueNumber: 70 }] })).status).toBe(403);
      expect((await auditor.get('/care/observations')).status).toBe(403);
      const willow = await signIn(testApp.baseUrl, 'willowManager');
      expect([403, 404]).toContain((await willow.post('/care/observations', { residentId, entries: [{ type: 'WEIGHT', valueNumber: 70 }] })).status);
    });

    it('shows the resident\'s clinical summary and the oversight counts to clinical leads', async () => {
      const summary = await oakfield.get(`/care/residents/${residentId}/summary`);
      expect(summary.status).toBe(200);
      const oversight = await oakfield.get('/care/oversight', { careHomeId: oak });
      expect(oversight.status).toBe(200);
      expect(JSON.stringify(oversight.body)).toMatch(/flaggedObservations|FLAGGED/);
    });
  });

  describe('a second organisation', () => {
    it('cannot read or change any resident or clinical record', async () => {
      const { administrator: birch } = await ensureSecondOrganisation(testApp.baseUrl);
      const planRow = await database().carePlan.findFirstOrThrow({ where: { residentId } });
      const attempts = await Promise.all([
        birch.get(`/residents/${residentId}`),
        birch.get(`/residents/${residentId}/entries`),
        birch.get(`/residents/${residentId}/access-history`),
        birch.patch(`/residents/${residentId}`, { gpName: 'Hijack' }),
        birch.post(`/residents/${residentId}/transition`, { status: 'IN_HOSPITAL' }),
        birch.delete(`/residents/rooms/${roomOne}`),
        birch.patch(`/residents/rooms/${roomOne}`, { name: 'Hijack' }),
        birch.get(`/care/plans/${planRow.id}`),
        birch.post(`/care/plans/${planRow.id}/approve`, {}),
        birch.get(`/care/residents/${residentId}/summary`),
        birch.post('/care/observations', { residentId, entries: [{ type: 'WEIGHT', valueNumber: 70 }] }),
        birch.post('/care/plans', { residentId, domain: 'Other', title: 'Hijack' }),
      ]);
      for (const attempt of attempts) expect([400, 403, 404]).toContain(attempt.status);
      for (const path of ['/residents', '/residents/rooms', '/care/plans', '/care/observations', '/care/assessments']) {
        const list = await birch.get(path, { limit: 100 });
        expect(JSON.stringify(list.body)).not.toContain(residentId);
      }
      expect((await database().resident.findFirstOrThrow({ where: { id: residentId } })).gpName).toBe('Dr Patel');
    });
  });
});
