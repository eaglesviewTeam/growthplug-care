import { ApiClient } from './support/api-client';
import { PEOPLE, activateUser, closeDatabase, database, DEMO_PASSWORD, ensureSecondOrganisation, homeId, signIn } from './support/fixtures';
import { createTestApp, type TestApp } from './support/test-app';

/**
 * One organisation can never reach another's records, and each role stops at its boundary.
 * CarePlus Paradise is the seeded organisation; Birch Care is created for these tests.
 */
describe('isolation between organisations and permission boundaries', () => {
  let testApp: TestApp;
  let birch: ApiClient;
  let paradise: ApiClient;
  let paradiseIds: Record<string, string> = {};

  /** [label, list path, detail path, model] for the records that hold an organisation's data. */
  const RESOURCES: Array<[string, string, (id: string) => string, string]> = [
    ['care home', '/care-homes', (id) => `/care-homes/${id}`, 'careHome'],
    ['region', '/regions', (id) => `/regions/${id}`, 'region'],
    ['user', '/users', (id) => `/users/${id}`, 'user'],
    ['compliance requirement', '/compliance/requirements', (id) => `/compliance/requirements/${id}`, 'complianceRequirement'],
    ['compliance assignment', '/compliance/register', (id) => `/compliance/assignments/${id}`, 'complianceAssignment'],
    ['audit', '/audits', (id) => `/audits/${id}`, 'audit'],
    ['audit template', '/audits/templates', (id) => `/audits/templates/${id}`, 'auditTemplate'],
    ['corrective action', '/actions', (id) => `/actions/${id}`, 'correctiveAction'],
    ['incident', '/incidents', (id) => `/incidents/${id}`, 'incident'],
    ['safeguarding case', '/safeguarding', (id) => `/safeguarding/${id}`, 'safeguardingCase'],
    ['risk', '/risks', (id) => `/risks/${id}`, 'risk'],
    ['complaint', '/complaints', (id) => `/complaints/${id}`, 'complaint'],
    ['task', '/tasks', (id) => `/tasks/${id}/activity`, 'task'],
  ];

  beforeAll(async () => {
    testApp = await createTestApp();
    paradise = await signIn(testApp.baseUrl, 'administrator');
    birch = (await ensureSecondOrganisation(testApp.baseUrl)).administrator;
    const db = database();
    const paradiseOrganisation = await db.organisation.findFirstOrThrow({ where: { legalName: 'CarePlus Paradise' } });
    for (const [label, , , model] of RESOURCES) {
      const row = await (db as any)[model].findFirst({ where: model === 'auditTemplate' || model === 'complianceRequirement' || model === 'user' || model === 'region' || model === 'careHome' || model === 'complianceAssignment' || model === 'audit' || model === 'task' || model === 'correctiveAction' || model === 'incident' || model === 'safeguardingCase' || model === 'risk' || model === 'complaint' ? { organisationId: paradiseOrganisation.id } : {} });
      if (row) paradiseIds[label] = row.id;
    }
  });
  afterAll(async () => {
    await testApp.close();
    await closeDatabase();
  });

  describe('a second organisation', () => {
    it.each(RESOURCES.map((entry) => [entry[0], entry[1], entry[2], entry[3]] as const))('cannot read CarePlus Paradise %s records, singly or in lists', async (label, listPath, detailPath) => {
      const id = paradiseIds[label];
      expect(id).toBeDefined();
      const single = await birch.get(detailPath(id));
      expect([403, 404]).toContain(single.status);
      const list = await birch.get(listPath, { limit: 100 });
      expect(JSON.stringify(list.body)).not.toContain(id);
    });

    it('cannot change or remove CarePlus Paradise records', async () => {
      const attempts = await Promise.all([
        birch.patch(`/care-homes/${paradiseIds['care home']}`, { name: 'Hijacked' }),
        birch.patch(`/users/${paradiseIds['user']}`, { firstName: 'Hijacked' }),
        birch.delete(`/care-homes/${paradiseIds['care home']}`),
        birch.patch(`/risks/${paradiseIds['risk']}`, { title: 'Hijacked' }),
        birch.patch(`/incidents/${paradiseIds['incident']}`, { title: 'Hijacked' }),
        birch.post(`/actions/${paradiseIds['corrective action']}/close`, {}),
        birch.post(`/audits/${paradiseIds['audit']}/approve`, {}),
        birch.post(`/complaints/${paradiseIds['complaint']}/close`, {}),
        birch.post(`/users/${paradiseIds['user']}/deactivate`),
      ]);
      for (const attempt of attempts) expect([400, 403, 404]).toContain(attempt.status);
      const home = await database().careHome.findFirstOrThrow({ where: { id: paradiseIds['care home'] } });
      expect(home.name).not.toBe('Hijacked');
      expect((await database().user.findFirstOrThrow({ where: { id: paradiseIds['user'] } })).accountStatus).not.toBe('DEACTIVATED');
    });

    it('cannot point its own records at CarePlus Paradise people or homes', async () => {
      const paradiseHome = paradiseIds['care home'];
      const paradiseUser = paradiseIds['user'];
      const category = (await birch.get('/incidents/categories')).body[0].id;
      const attempts = await Promise.all([
        birch.post('/incidents', { careHomeId: paradiseHome, categoryId: category, title: 'Cross-organisation', incidentAt: new Date().toISOString(), description: 'Should be refused.', severity: 'LOW' }),
        birch.post('/risks', { careHomeId: paradiseHome, title: 'Cross-organisation', category: 'Staffing', description: 'Should be refused.', ownerId: paradiseUser, likelihood: 2, impact: 2 }),
        birch.post('/actions', { careHomeId: paradiseHome, title: 'Cross-organisation action' }),
        birch.post('/complaints', { careHomeId: paradiseHome, category: 'Communication', complainantName: 'Someone', description: 'Should be refused.' }),
        birch.post('/safeguarding', { careHomeId: paradiseHome, concernCategory: 'Neglect and acts of omission', individualName: 'Someone', description: 'Should be refused entirely.' }),
        birch.post('/tasks', { title: 'Cross-organisation task', assigneeId: paradiseUser }),
      ]);
      for (const attempt of attempts) expect([400, 403, 404]).toContain(attempt.status);
      expect(await database().incident.count({ where: { title: 'Cross-organisation' } })).toBe(0);
      expect(await database().risk.count({ where: { title: 'Cross-organisation' } })).toBe(0);
    });

    it('sees only its own people, audit log, notifications and dashboard figures', async () => {
      const users = (await birch.get('/users', { limit: 100 })).body.data.map((user: { email: string }) => user.email);
      expect(users.every((email: string) => email.endsWith('@birchcare.test'))).toBe(true);
      const log = await birch.get('/audit-logs', { limit: 100 });
      expect(JSON.stringify(log.body)).not.toContain('Sarah Mitchell');
      const overview = await birch.get('/dashboard/overview');
      expect(overview.status).toBe(200);
      expect(JSON.stringify(overview.body)).not.toContain('Oakfield');
      expect((await birch.get('/notifications', { limit: 100 })).body.data).toEqual(expect.not.arrayContaining([expect.objectContaining({ link: expect.stringContaining(paradiseIds['incident']) })]));
    });

    it('cannot reach CarePlus Paradise files', async () => {
      const upload = await paradise.upload('/evidence', { title: 'CarePlus Paradise private file', careHomeId: await homeId('OAK') }, { name: 'private.txt', content: 'only for CarePlus Paradise', type: 'text/plain' });
      expect(upload.status).toBe(201);
      const response = await fetch(`${testApp.baseUrl}/evidence/${upload.body.id}/download`, { headers: { authorization: `Bearer ${birch.token}` } });
      expect([403, 404]).toContain(response.status);
      expect(JSON.stringify((await birch.get('/evidence', { limit: 100 })).body)).not.toContain(upload.body.id);
    });

    it('cannot use a CarePlus Paradise token against the platform console', async () => {
      expect((await paradise.get('/admin/organisations')).status).toBeGreaterThanOrEqual(401);
      expect((await birch.get('/admin/organisations')).status).toBeGreaterThanOrEqual(401);
    });
  });

  describe('permission boundaries within an organisation', () => {
    const ROUTES_STAFF_CANNOT_READ = ['/users', '/roles', '/audit-logs', '/compliance/register', '/audits', '/incidents', '/risks', '/complaints', '/safeguarding', '/imports', '/reports'];

    it.each(ROUTES_STAFF_CANNOT_READ)('stops a staff member reading %s', async (path) => {
      const staff = await signIn(testApp.baseUrl, 'staff');
      expect([403, 404]).toContain((await staff.get(path)).status);
    });

    it('gives a read-only assignment sight of records but no way to change them', async () => {
      const email = 'e2e.readonly@careplusparadise.test';
      const roles = (await paradise.get('/roles')).body;
      const managerRole = roles.find((role: { key: string }) => role.key === 'care_home_manager');
      if (!(await database().user.findFirst({ where: { email } }))) {
        const invited = await paradise.post('/users', { firstName: 'Read', lastName: 'Only', email, assignments: [{ roleId: managerRole.id, scopeType: 'CARE_HOME', careHomeId: await homeId('OAK'), readOnly: true }] });
        expect(invited.status).toBe(201);
      }
      await activateUser(email);
      const readOnly = await new ApiClient(testApp.baseUrl).login(email, DEMO_PASSWORD);
      expect((await readOnly.get('/incidents')).status).toBe(200);
      expect((await readOnly.get('/risks')).status).toBe(200);
      const category = (await readOnly.get('/incidents/categories')).body;
      const write = await readOnly.post('/incidents', { careHomeId: await homeId('OAK'), categoryId: category[0]?.id, title: 'Should not be allowed', incidentAt: new Date().toISOString(), description: 'Read-only users cannot report.', severity: 'LOW' });
      expect(write.status).toBe(403);
      expect((await readOnly.post('/actions', { careHomeId: await homeId('OAK'), title: 'Not allowed either' })).status).toBe(403);
    });

    it('stops honouring temporary access once it has expired', async () => {
      const email = 'e2e.temporary@careplusparadise.test';
      const managerRole = (await paradise.get('/roles')).body.find((role: { key: string }) => role.key === 'care_home_manager');
      if (!(await database().user.findFirst({ where: { email } }))) {
        const invited = await paradise.post('/users', { firstName: 'Temp', lastName: 'Cover', email, assignments: [{ roleId: managerRole.id, scopeType: 'CARE_HOME', careHomeId: await homeId('WIL'), expiresAt: new Date(Date.now() + 86_400_000).toISOString() }] });
        expect(invited.status).toBe(201);
      }
      await activateUser(email);
      const cover = await new ApiClient(testApp.baseUrl).login(email, DEMO_PASSWORD);
      expect((await cover.get('/incidents')).status).toBe(200);
      await database().userRoleAssignment.updateMany({ where: { user: { email } }, data: { expiresAt: new Date(Date.now() - 60_000) } });
      const expired = await new ApiClient(testApp.baseUrl).login(email, DEMO_PASSWORD);
      expect((await expired.get('/incidents')).status).toBe(403);
    });

    it('lets a deactivated person sign in no more, and revokes sessions immediately', async () => {
      const email = 'e2e.leaver@careplusparadise.test';
      const staffRole = (await paradise.get('/roles')).body.find((role: { key: string }) => role.key === 'staff_member');
      if (!(await database().user.findFirst({ where: { email } }))) {
        expect((await paradise.post('/users', { firstName: 'Lea', lastName: 'Ver', email, assignments: [{ roleId: staffRole.id, scopeType: 'CARE_HOME', careHomeId: await homeId('OAK') }] })).status).toBe(201);
      }
      await activateUser(email);
      const leaver = await new ApiClient(testApp.baseUrl).login(email, DEMO_PASSWORD);
      expect((await leaver.get('/auth/me')).status).toBe(200);
      const person = await database().user.findFirstOrThrow({ where: { email } });
      expect((await paradise.post(`/users/${person.id}/deactivate`)).status).toBe(200);
      expect([401, 403]).toContain((await leaver.get('/auth/me')).status);
      expect([401, 403]).toContain((await new ApiClient(testApp.baseUrl).post('/auth/login', { email, password: DEMO_PASSWORD })).status);
    });

    it('locks an account after repeated wrong passwords', async () => {
      const email = PEOPLE.elmManager;
      const attacker = new ApiClient(testApp.baseUrl);
      for (let attempt = 0; attempt < 6; attempt++) await attacker.post('/auth/login', { email, password: 'wrong-password' });
      expect((await attacker.post('/auth/login', { email, password: DEMO_PASSWORD })).status).toBeGreaterThanOrEqual(401);
      await database().user.updateMany({ where: { email }, data: { failedLoginCount: 0, lockedUntil: null } });
    });
  });
});
