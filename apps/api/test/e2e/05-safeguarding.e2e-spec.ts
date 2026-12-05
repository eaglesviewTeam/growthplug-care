import { ApiClient } from './support/api-client';
import { closeDatabase, database, homeId, isoDate, personWithPermissions, signIn } from './support/fixtures';
import { createTestApp, type TestApp } from './support/test-app';

const SECRET = 'Demonstration concern: carer saw a bruise on resident Margaret Hollis.';

/** Process 8: safeguarding restrictions. Restricted by permission, access-logged, confidential reporter hidden, nothing sensitive in ordinary surfaces. */
describe('safeguarding: restricted access and confidentiality', () => {
  let testApp: TestApp;
  let staff: ApiClient;
  let oakfield: ApiClient;
  let compliance: ApiClient;
  let administrator: ApiClient;
  let reader: ApiClient;
  let oak: string;
  let caseId: string;
  let reference: string;

  beforeAll(async () => {
    testApp = await createTestApp();
    staff = await signIn(testApp.baseUrl, 'staff');
    oakfield = await signIn(testApp.baseUrl, 'oakfieldManager');
    compliance = await signIn(testApp.baseUrl, 'complianceManager');
    administrator = await signIn(testApp.baseUrl, 'administrator');
    reader = await personWithPermissions(testApp.baseUrl, administrator, { key: 'safeguarding-reader', permissions: ['safeguarding:view', 'careHome:view', 'dashboard:view', 'evidence:view', 'auditLog:view'], homeCode: 'OAK' });
    oak = await homeId('OAK');
  });
  afterAll(async () => {
    await testApp.close();
    await closeDatabase();
  });

  it('lets any staff member raise a concern confidentially and gives back only a reference', async () => {
    const raised = await staff.post('/safeguarding', { careHomeId: oak, concernCategory: 'Neglect and acts of omission', individualName: 'Margaret Hollis', description: SECRET, isConfidential: true, severity: 'HIGH' });
    expect(raised.status).toBe(201);
    expect(raised.body.reference).toMatch(/^SG-\d{4}-\d{4}$/);
    expect(raised.body.id).toBeNull();
    reference = raised.body.reference;
    caseId = (await database().safeguardingCase.findFirstOrThrow({ where: { reference } })).id;
  });

  it('cannot be read back by the person who raised it', async () => {
    expect((await staff.get('/safeguarding')).status).toBe(403);
    expect([403, 404]).toContain((await staff.get(`/safeguarding/${caseId}`)).status);
  });

  describe('people without safeguarding:view', () => {
    it.each([
      ['list', '/safeguarding'],
      ['stats', '/safeguarding/stats'],
    ])('are refused the %s', async (_label, path) => {
      for (const client of [oakfield, compliance]) expect((await client.get(path)).status).toBe(403);
    });

    it('are refused the case, its conversation, its history and its status changes', async () => {
      for (const client of [oakfield, compliance]) {
        expect([403, 404]).toContain((await client.get(`/safeguarding/${caseId}`)).status);
        expect([403, 404]).toContain((await client.get(`/safeguarding/${caseId}/activity`)).status);
        expect([403, 404]).toContain((await client.get(`/safeguarding/${caseId}/access-history`)).status);
        expect([403, 404]).toContain((await client.post(`/safeguarding/${caseId}/transition`, { status: 'ASSESSMENT' })).status);
        expect([403, 404]).toContain((await client.patch(`/safeguarding/${caseId}`, { severity: 'LOW' })).status);
      }
    });

    it('do not see safeguarding on the dashboard', async () => {
      const overview = await compliance.get('/dashboard/overview');
      expect(overview.status).toBe(200);
      expect(overview.body.safeguarding).toBeNull();
    });

    it('cannot attach or download evidence linked to a case', async () => {
      const upload = await oakfield.upload('/evidence', { title: 'Photo', linkedEntityType: 'SafeguardingCase', linkedEntityId: caseId }, { name: 'photo.txt', content: 'x', type: 'text/plain' });
      expect([403, 404]).toContain(upload.status);
    });
  });

  describe('the safeguarding lead', () => {
    let leadId: string;
    beforeAll(async () => {
      leadId = (await database().user.findFirstOrThrow({ where: { email: 'sarah.mitchell@careplusparadise.test' } })).id;
    });

    it('sees the case, including who reported it, because they can assign leads', async () => {
      const detail = await administrator.get(`/safeguarding/${caseId}`);
      expect(detail.status).toBe(200);
      expect(JSON.stringify(detail.body)).toContain('Priya Nair');
      expect(detail.body.status).toBe('RAISED');
    });

    it('hides a confidential reporter from a reader who cannot assign leads', async () => {
      const detail = await reader.get(`/safeguarding/${caseId}`);
      expect(detail.status).toBe(200);
      expect(JSON.stringify(detail.body)).not.toContain('Priya');
      expect(JSON.stringify(detail.body)).not.toContain(await reporterId());
      const thread = await reader.get(`/safeguarding/${caseId}/activity`);
      expect(JSON.stringify(thread.body)).not.toContain('Priya');
    });

    it('needs a lead before assessment, and the lead must be able to read safeguarding', async () => {
      expect((await administrator.post(`/safeguarding/${caseId}/transition`, { status: 'ASSESSMENT' })).status).toBeGreaterThanOrEqual(400);
      const unsuitable = await administrator.put(`/safeguarding/${caseId}/lead`, { leadId: (await database().user.findFirstOrThrow({ where: { email: 'priya.nair@careplusparadise.test' } })).id });
      expect(unsuitable.status).toBeGreaterThanOrEqual(400);
      expect((await administrator.put(`/safeguarding/${caseId}/lead`, { leadId })).status).toBe(200);
    });

    it('moves through the stages in order and cannot skip ahead', async () => {
      expect((await administrator.post(`/safeguarding/${caseId}/transition`, { status: 'FOLLOW_UP' })).status).toBeGreaterThanOrEqual(400);
      expect((await administrator.post(`/safeguarding/${caseId}/transition`, { status: 'ASSESSMENT' })).status).toBe(200);
      await administrator.patch(`/safeguarding/${caseId}`, { riskAssessment: 'Resident is at moderate risk; daily skin checks started.' });
      expect((await administrator.post(`/safeguarding/${caseId}/transition`, { status: 'INVESTIGATION' })).status).toBe(200);
    });

    it('records the external referral separately from the case status', async () => {
      const early = await administrator.put(`/safeguarding/${caseId}/referral`, { status: 'REFERRED' });
      expect(early.status).toBeGreaterThanOrEqual(400);
      const pending = await administrator.put(`/safeguarding/${caseId}/referral`, { status: 'PENDING' });
      expect(pending.status).toBe(200);
      expect(pending.body.status).toBe('INVESTIGATION');
      expect(pending.body.referralStatus).toBe('PENDING');
    });

    it('will not close while a referral is pending, then closes with an outcome', async () => {
      await administrator.post(`/safeguarding/${caseId}/transition`, { status: 'FOLLOW_UP' });
      const blocked = await administrator.post(`/safeguarding/${caseId}/transition`, { status: 'CLOSED', outcome: 'Substantiated; plan agreed.', comments: 'Closing.' });
      expect(blocked.status).toBeGreaterThanOrEqual(400);
      const referred = await administrator.put(`/safeguarding/${caseId}/referral`, { status: 'REFERRED', agency: 'Local authority safeguarding team', referralDate: isoDate(0), reference: 'LA-4471' });
      expect(referred.status).toBe(200);
      const closed = await administrator.post(`/safeguarding/${caseId}/transition`, { status: 'CLOSED', outcome: 'Substantiated; plan agreed.', comments: 'Referral made and plan in place.' });
      expect(closed.status).toBe(200);
      expect(closed.body.status).toBe('CLOSED');
    });

    it('keeps a full access and change history that holders of assign can read', async () => {
      const history = await administrator.get(`/safeguarding/${caseId}/access-history`);
      expect(history.status).toBe(200);
      const actions = JSON.stringify(history.body);
      expect(actions).toContain('VIEWED');
      expect(actions).toContain('STATUS_CHANGED');
      expect(actions).not.toContain('Margaret Hollis');
      expect([403, 404]).toContain((await reader.get(`/safeguarding/${caseId}/access-history`)).status);
    });
  });

  describe('nothing sensitive leaks into ordinary surfaces', () => {
    it('keeps the concern out of notifications and tasks', async () => {
      const notifications = await database().notification.findMany({ where: { link: { contains: caseId } } });
      expect(notifications.length).toBeGreaterThan(0);
      for (const note of notifications) expect(`${note.title} ${note.body ?? ''}`).not.toMatch(/Margaret|Hollis|bruise|Neglect/);
      const tasks = await database().task.findMany({ where: { sourceType: 'SafeguardingCase', sourceId: caseId } });
      for (const task of tasks) expect(`${task.title} ${task.description ?? ''}`).not.toMatch(/Margaret|Hollis|bruise/);
    });

    it('keeps the concern out of the audit log, even for people who can see it', async () => {
      const entries = await database().auditLog.findMany({ where: { OR: [{ entityId: caseId }, { entityType: 'SafeguardingCase' }] } });
      expect(entries.length).toBeGreaterThan(0);
      expect(JSON.stringify(entries)).not.toMatch(/Margaret|Hollis|bruise/);
    });

    it('hides case entries in the activity log from people who cannot read safeguarding', async () => {
      const log = await compliance.get('/audit-logs', { limit: 100 });
      expect(log.status).toBe(200);
      expect(JSON.stringify(log.body)).not.toContain(caseId);
    });

    it('keeps files linked to a case away from people without safeguarding:view, even with evidence:view', async () => {
      const upload = await administrator.upload('/evidence', { title: 'Body map', linkedEntityType: 'SafeguardingCase', linkedEntityId: caseId }, { name: 'body-map.txt', content: 'confidential', type: 'text/plain' });
      expect(upload.status).toBe(201);
      const evidenceId = upload.body.id;
      const asCompliance = await compliance.get('/evidence', { limit: 100 });
      expect(JSON.stringify(asCompliance.body)).not.toContain(evidenceId);
      const download = await fetch(`${testApp.baseUrl}/evidence/${evidenceId}/download`, { headers: { authorization: `Bearer ${compliance.token}` } });
      expect([403, 404]).toContain(download.status);
      const asReader = await fetch(`${testApp.baseUrl}/evidence/${evidenceId}/download`, { headers: { authorization: `Bearer ${reader.token}` } });
      expect(asReader.status).toBe(200);
    });

    it('shows only the reference on a corrective action raised from a case', async () => {
      const action = await administrator.post('/actions', { title: 'Review overnight repositioning checks', sourceType: 'SAFEGUARDING', sourceId: caseId });
      expect(action.status).toBe(201);
      expect(JSON.stringify(action.body)).not.toMatch(/Margaret|Hollis|bruise/);
      const asManager = await oakfield.get(`/actions/${action.body.id}`);
      expect(asManager.status).toBe(200);
      expect(asManager.body.sourceReference).toBe(reference);
      expect(asManager.body.sourceTitle ?? null).toBeNull();
    });
  });

  async function reporterId(): Promise<string> {
    return (await database().user.findFirstOrThrow({ where: { email: 'priya.nair@careplusparadise.test' } })).id;
  }
});
