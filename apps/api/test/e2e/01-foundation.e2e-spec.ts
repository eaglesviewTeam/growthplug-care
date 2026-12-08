import { ApiClient } from './support/api-client';
import { SECOND_ORGANISATION, closeDatabase, database, ensureSecondOrganisation, homeId, signIn, signInPlatformAdmin } from './support/fixtures';
import { createTestApp, type TestApp } from './support/test-app';

/** Process 1 and 2: organisation and home creation, user invitation and permissions. */
describe('foundation: organisations, homes, invitations and permissions', () => {
  let testApp: TestApp;
  beforeAll(async () => {
    testApp = await createTestApp();
  });
  afterAll(async () => {
    await testApp.close();
    await closeDatabase();
  });

  describe('organisation and home creation', () => {
    let birch: ApiClient;
    it('lets the platform console create an organisation with its first administrator', async () => {
      const platform = await signInPlatformAdmin(testApp.baseUrl);
      const created = await platform.post('/admin/organisations', {
        legalName: SECOND_ORGANISATION.legalName,
        contactEmail: 'hello@birchcare.test',
        subscriptionPackage: 'FULL_PLATFORM',
        administrator: { firstName: 'Beth', lastName: 'Birch', email: SECOND_ORGANISATION.administratorEmail },
      });
      expect([201, 409]).toContain(created.status);
      const listed = await platform.get('/admin/organisations', { search: 'Birch' });
      expect(listed.status).toBe(200);
      expect(JSON.stringify(listed.body)).toContain('Birch Care Ltd');
    });

    it('seeds the built-in roles for the new organisation', async () => {
      const { administrator } = await ensureSecondOrganisation(testApp.baseUrl);
      birch = administrator;
      const roles = await birch.get('/roles', { limit: 100 });
      expect(roles.status).toBe(200);
      const keys = roles.body.map((role: { key: string }) => role.key);
      expect(keys).toEqual(expect.arrayContaining(['organisation_administrator', 'care_home_manager', 'staff_member', 'safeguarding_lead']));
    });

    it('lets the new administrator create a region, a care home and a department', async () => {
      const region = await birch.post('/regions', { name: 'Midlands', code: 'MID' });
      expect(region.status).toBe(201);
      const home = await birch.post('/care-homes', { name: 'Birch Lodge', code: 'BIR', regionId: region.body.id, registeredBeds: 30, operationalBeds: 28 });
      expect(home.status).toBe(201);
      expect(home.body.code).toBe('BIR');
      const duplicate = await birch.post('/care-homes', { name: 'Another', code: 'BIR' });
      expect(duplicate.status).toBe(409);
      const list = await birch.get('/care-homes');
      expect(list.body.data.map((entry: { code: string }) => entry.code)).toContain('BIR');
    });

    it('keeps the new organisation apart from CarePlus Paradise', async () => {
      const codes = (await birch.get('/care-homes', { limit: 100 })).body.data.map((entry: { code: string }) => entry.code);
      expect(codes).not.toContain('OAK');
    });
  });

  describe('invitation and permissions', () => {
    it('invites a person with a role at one home, who stays invited until they accept', async () => {
      const administrator = await signIn(testApp.baseUrl, 'administrator');
      const roles = await administrator.get('/roles', { limit: 100 });
      const staffRole = roles.body.find((role: { key: string }) => role.key === 'staff_member');
      const email = `new.starter.${Date.now()}@careplusparadise.test`;
      const invited = await administrator.post('/users', {
        firstName: 'New',
        lastName: 'Starter',
        email,
        jobTitle: 'Care Assistant',
        assignments: [{ roleId: staffRole.id, scopeType: 'CARE_HOME', careHomeId: await homeId('OAK') }],
      });
      expect(invited.status).toBe(201);
      expect(invited.body.accountStatus).toBe('INVITED');
      const again = await administrator.post('/users', { firstName: 'New', lastName: 'Starter', email, assignments: [{ roleId: staffRole.id, scopeType: 'CARE_HOME', careHomeId: await homeId('OAK') }] });
      expect(again.status).toBe(409);
      const attempt = await new ApiClient(testApp.baseUrl).post('/auth/login', { email, password: 'anything-at-all' });
      expect(attempt.status).toBe(401);
    });

    it('requires at least one role and location', async () => {
      const administrator = await signIn(testApp.baseUrl, 'administrator');
      const result = await administrator.post('/users', { firstName: 'No', lastName: 'Role', email: `no.role.${Date.now()}@careplusparadise.test`, assignments: [] });
      expect(result.status).toBe(400);
    });

    it('stops a staff member listing or inviting people', async () => {
      const staff = await signIn(testApp.baseUrl, 'staff');
      expect((await staff.get('/users')).status).toBe(403);
      expect((await staff.post('/users', { firstName: 'A', lastName: 'B', email: 'x@y.test', assignments: [] })).status).toBe(403);
      expect((await staff.get('/roles')).status).toBe(403);
    });

    it('narrows lists to the homes a person is assigned to', async () => {
      const oakfield = await signIn(testApp.baseUrl, 'oakfieldManager');
      const regional = await signIn(testApp.baseUrl, 'regionalManager');
      const administrator = await signIn(testApp.baseUrl, 'administrator');
      const codes = async (client: ApiClient) => (await client.get('/care-homes', { limit: 100 })).body.data.map((entry: { code: string }) => entry.code);
      expect(await codes(oakfield)).toEqual(['OAK']);
      expect((await codes(regional)).length).toBeGreaterThan(1);
      expect((await codes(administrator)).length).toBeGreaterThanOrEqual(3);
      const willow = await homeId('WIL');
      expect([403, 404]).toContain((await oakfield.get(`/care-homes/${willow}`)).status);
    });

    it('stops a home manager granting organisation-wide access or permissions they do not hold', async () => {
      const oakfield = await signIn(testApp.baseUrl, 'oakfieldManager');
      const administrator = await signIn(testApp.baseUrl, 'administrator');
      const roles = (await administrator.get('/roles')).body;
      const adminRole = roles.find((role: { key: string }) => role.key === 'organisation_administrator');
      const staff = (await administrator.get('/users', { search: 'priya' })).body.data[0];
      const grant = await oakfield.post(`/users/${staff.id}/assignments`, { roleId: adminRole.id, scopeType: 'ORGANISATION' });
      expect([403, 404]).toContain(grant.status);
      expect((await oakfield.post('/roles', { name: 'Everything', permissions: ['audit:configure'] })).status).toBe(403);
    });

    it('keeps at least one organisation administrator', async () => {
      const administrator = await signIn(testApp.baseUrl, 'administrator');
      const me = await administrator.get('/auth/me');
      const result = await administrator.post(`/users/${me.body.id ?? me.body.profile?.id}/deactivate`);
      expect([400, 403, 409]).toContain(result.status);
    });

    it('records who did what in the audit log', async () => {
      const administrator = await signIn(testApp.baseUrl, 'administrator');
      const log = await administrator.get('/audit-logs', { limit: 50 });
      expect(log.status).toBe(200);
      expect(JSON.stringify(log.body)).toContain('user.invited');
      expect((await (await signIn(testApp.baseUrl, 'staff')).get('/audit-logs')).status).toBe(403);
    });

    it('lets people read only their own profile data and the modules they have', async () => {
      const staff = await signIn(testApp.baseUrl, 'staff');
      const me = await staff.get('/auth/me');
      expect(me.status).toBe(200);
      expect(JSON.stringify(me.body)).not.toContain('passwordHash');
      const owner = await database().user.findFirstOrThrow({ where: { email: 'priya.nair@careplusparadise.test' } });
      expect(owner.passwordHash).toBeTruthy();
    });
  });
});
