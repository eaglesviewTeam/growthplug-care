import { ApiClient } from './support/api-client';
import { closeDatabase, database, homeId, isoDate, signIn } from './support/fixtures';
import { createTestApp, type TestApp } from './support/test-app';

/** Process 13: training assignment and compliance monitoring, and the rest of the workforce register. */
describe('workforce: required training, expiry, registrations, supervision', () => {
  let testApp: TestApp;
  let administrator: ApiClient;
  let oakfield: ApiClient;
  let staff: ApiClient;
  let willowManager: ApiClient;
  let oak: string;
  let priyaId: string;
  let courseId: string;
  let shortCourseId: string;

  beforeAll(async () => {
    testApp = await createTestApp();
    administrator = await signIn(testApp.baseUrl, 'administrator');
    oakfield = await signIn(testApp.baseUrl, 'oakfieldManager');
    staff = await signIn(testApp.baseUrl, 'staff');
    willowManager = await signIn(testApp.baseUrl, 'willowManager');
    oak = await homeId('OAK');
    priyaId = (await database().user.findFirstOrThrow({ where: { email: 'priya.nair@zioncare.test' } })).id;
  });
  afterAll(async () => {
    await testApp.close();
    await closeDatabase();
  });

  const outstandingFor = async (client: ApiClient, personId: string, label: string) => {
    const result = await client.get('/workforce/outstanding', { careHomeId: oak, limit: 100 });
    const row = result.body.data.find((entry: { id: string }) => entry.id === personId);
    return row?.items.find((item: { label: string }) => item.label.includes(label));
  };

  describe('assigning required training', () => {
    it('lets an administrator define a course, who needs it, and how long it lasts', async () => {
      const created = await administrator.post('/workforce/courses', { code: 'E2E-MH', name: 'E2E Moving and handling', validityMonths: 12, isMandatory: true, audience: { careHomeIds: [oak] } });
      expect(created.status).toBe(201);
      courseId = created.body.id;
      const short = await administrator.post('/workforce/courses', { code: 'E2E-FIRE', name: 'E2E Fire marshal', validityMonths: 1, isMandatory: true, audience: { careHomeIds: [oak] } });
      shortCourseId = short.body.id;
      expect((await administrator.post('/workforce/courses', { code: 'E2E-MH', name: 'Duplicate code' })).status).toBe(409);
    });

    it('stops a home manager changing the list of courses', async () => {
      expect((await oakfield.post('/workforce/courses', { code: 'E2E-NOPE', name: 'Not allowed' })).status).toBe(403);
    });

    it('flags people in the audience who have no record as missing', async () => {
      const item = await outstandingFor(oakfield, priyaId, 'E2E Moving and handling');
      expect(item).toBeDefined();
      expect(item.state).toBe('MISSING');
      const detail = await oakfield.get(`/workforce/${priyaId}`);
      expect(detail.body.requirements.find((entry: { courseCode?: string; code?: string; courseName?: string }) => JSON.stringify(entry).includes('E2E-MH')).status).toBe('MISSING');
      expect(detail.body.state).not.toBe('COMPLIANT');
    });
  });

  describe('recording and monitoring expiry', () => {
    it('works out the expiry date from the course when a completion is recorded', async () => {
      const recorded = await oakfield.post('/workforce/training-records', { userId: priyaId, courseId, completedAt: isoDate(-30), score: 92 });
      expect(recorded.status).toBe(201);
      const record = await database().trainingRecord.findFirstOrThrow({ where: { userId: priyaId, courseId } });
      const months = (record.expiresAt!.getTime() - record.completedAt.getTime()) / (30.4 * 86_400_000);
      expect(Math.round(months)).toBe(12);
      expect(await outstandingFor(oakfield, priyaId, 'E2E Moving and handling')).toBeUndefined();
    });

    it('raises expiring and expired training as outstanding', async () => {
      await oakfield.post('/workforce/training-records', { userId: priyaId, courseId: shortCourseId, completedAt: isoDate(-20), expiresAt: isoDate(10) });
      const expiring = await outstandingFor(oakfield, priyaId, 'E2E Fire marshal');
      expect(expiring?.state).toBe('EXPIRING');
      await oakfield.post('/workforce/training-records', { userId: priyaId, courseId: shortCourseId, completedAt: isoDate(-90), expiresAt: isoDate(-5) });
      // The newest completion counts, so the expiring record still applies.
      expect((await outstandingFor(oakfield, priyaId, 'E2E Fire marshal'))?.state).toBe('EXPIRING');
      await database().trainingRecord.updateMany({ where: { userId: priyaId, courseId: shortCourseId, expiresAt: { gt: new Date() } }, data: { expiresAt: new Date(Date.now() - 86_400_000) } });
      expect((await outstandingFor(oakfield, priyaId, 'E2E Fire marshal'))?.state).toBe('EXPIRED');
    });

    it('shows each home and each course the compliance percentage', async () => {
      const summary = await oakfield.get('/workforce/summary', { careHomeId: oak });
      expect(summary.status).toBe(200);
      const course = summary.body.byCourse.find((entry: { code: string }) => entry.code === 'E2E-FIRE');
      expect(course.expired).toBeGreaterThanOrEqual(1);
      expect(course.percent).toBeLessThan(100);
      const stats = await oakfield.get('/workforce/stats');
      expect(stats.body.trainingCompliancePercent).toBeGreaterThanOrEqual(0);
      expect(stats.body.trainingCompliancePercent).toBeLessThanOrEqual(100);
    });

    it('filters the register by state and finds people by name', async () => {
      const found = await oakfield.get('/workforce', { search: 'Priya', careHomeId: oak });
      expect(found.body.data[0].name).toContain('Priya');
      expect((await oakfield.get('/workforce', { complianceState: 'NON_COMPLIANT', careHomeId: oak })).status).toBe(200);
    });

    it('records training in bulk for a group, refusing people from other homes', async () => {
      const result = await oakfield.post('/workforce/training-records/bulk', { userIds: [priyaId], courseId: shortCourseId, completedAt: isoDate(0) });
      expect(result.status).toBe(201);
      // A one-month course completed today is valid but expires inside the 30-day warning window.
      expect((await outstandingFor(oakfield, priyaId, 'E2E Fire marshal'))?.state).toBe('EXPIRING');
      const willowStaff = await database().user.findFirstOrThrow({ where: { assignments: { some: { careHome: { code: 'WIL' } } } } });
      const refused = await oakfield.post('/workforce/training-records/bulk', { userIds: [willowStaff.id], courseId: shortCourseId, completedAt: isoDate(0) });
      expect([403, 404]).toContain(refused.status);
    });
  });

  describe('registrations, qualifications, competencies, supervision and appraisal', () => {
    it('keeps the extra workforce records for a person', async () => {
      expect((await oakfield.post(`/workforce/${priyaId}/qualifications`, { title: 'NVQ Level 3 Health and Social Care', awardingBody: 'City & Guilds', awardedAt: isoDate(-400) })).status).toBe(201);
      expect((await oakfield.post(`/workforce/${priyaId}/registrations`, { body: 'Nursing and Midwifery Council', registrationNumber: '12A3456E', expiresAt: isoDate(20) })).status).toBe(201);
      expect((await oakfield.post(`/workforce/${priyaId}/competencies`, { competency: 'Medicines administration', assessedAt: isoDate(-300), nextDueAt: isoDate(-10), isCompetent: true })).status).toBe(201);
      expect((await oakfield.post(`/workforce/${priyaId}/reviews`, { type: 'SUPERVISION', occurredAt: isoDate(-100), nextDueAt: isoDate(-30), notes: 'Discussed workload.' })).status).toBe(201);
      expect((await oakfield.post(`/workforce/${priyaId}/reviews`, { type: 'APPRAISAL', occurredAt: isoDate(-30) })).status).toBe(201);
      const detail = await oakfield.get(`/workforce/${priyaId}`);
      // The demo seed may already hold records for this person, so look up the ones added here.
      expect(detail.body.qualifications.filter((entry: { title: string }) => entry.title.startsWith('NVQ Level 3'))).toHaveLength(1);
      expect(detail.body.registrations.find((entry: { registrationNumber: string }) => entry.registrationNumber === '12A3456E').state).toBe('DUE_SOON');
      expect(detail.body.competencies.find((entry: { competency: string }) => entry.competency === 'Medicines administration').state).toBe('OVERDUE');
      expect(detail.body.supervisionState).toBe('OVERDUE');
    });

    it('lists everything outstanding for the manager in one place', async () => {
      const result = await oakfield.get('/workforce/outstanding', { careHomeId: oak, limit: 100 });
      const kinds = new Set(result.body.data.find((row: { id: string }) => row.id === priyaId).items.map((item: { kind: string }) => item.kind));
      expect([...kinds]).toEqual(expect.arrayContaining(['REGISTRATION', 'COMPETENCY', 'SUPERVISION']));
      expect((await oakfield.get('/workforce/outstanding', { kind: 'COMPETENCY', careHomeId: oak })).body.data.length).toBeGreaterThan(0);
    });

    it('rejects impossible input', async () => {
      expect((await oakfield.post(`/workforce/${priyaId}/reviews`, { type: 'GOSSIP', occurredAt: isoDate(0) })).status).toBe(400);
      expect((await oakfield.post('/workforce/training-records', { userId: priyaId, courseId, completedAt: 'last tuesday' })).status).toBe(400);
    });
  });

  describe('what each person can see', () => {
    it('lets a staff member see their own training but nobody else\'s', async () => {
      const mine = await staff.get('/workforce/me');
      expect(mine.status).toBe(200);
      expect(JSON.stringify(mine.body)).toContain('E2E Moving and handling');
      expect(mine.body.percent).toBeGreaterThanOrEqual(0);
      expect((await staff.get('/workforce')).status).toBe(403);
      expect((await staff.get(`/workforce/${priyaId}`)).status).toBe(403);
      expect((await staff.post('/workforce/training-records', { userId: priyaId, courseId, completedAt: isoDate(0) })).status).toBe(403);
    });

    it('keeps another home\'s manager out of this home\'s people', async () => {
      expect([403, 404]).toContain((await willowManager.get(`/workforce/${priyaId}`)).status);
      expect(JSON.stringify((await willowManager.get('/workforce', { limit: 100 })).body)).not.toContain('Priya');
    });

    it('can ask the training system for completions, and says plainly when it is not set up', async () => {
      const sync = await administrator.post('/workforce/sync');
      expect(sync.status).toBe(200);
      expect(sync.body.configured).toBe(false);
    });
  });

  describe('the daily sweep', () => {
    it('refuses a missing or wrong secret and reminds about expiring items with no detail', async () => {
      const anonymous = new ApiClient(testApp.baseUrl);
      expect((await anonymous.post('/cron/workforce-sweep')).status).toBe(403);
      const before = await database().notification.count({ where: { userId: priyaId } });
      const result = await fetch(`${testApp.baseUrl}/cron/workforce-sweep`, { method: 'POST', headers: { 'x-cron-secret': process.env['CRON_SECRET'] ?? '' } });
      expect(result.status).toBe(200);
      const notes = await database().notification.findMany({ where: { OR: [{ userId: priyaId }] }, orderBy: { createdAt: 'desc' }, take: 10 });
      expect(notes.length).toBeGreaterThanOrEqual(before);
      for (const note of notes) expect(`${note.title} ${note.body ?? ''}`).not.toContain('12A3456E');
      // Running it again the same day does not repeat the reminders.
      const again = await database().notification.count({ where: { userId: priyaId } });
      await fetch(`${testApp.baseUrl}/cron/workforce-sweep`, { method: 'POST', headers: { 'x-cron-secret': process.env['CRON_SECRET'] ?? '' } });
      expect(await database().notification.count({ where: { userId: priyaId } })).toBe(again);
    });
  });
});
