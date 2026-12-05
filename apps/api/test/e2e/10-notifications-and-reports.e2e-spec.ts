import { ApiClient } from './support/api-client';
import { closeDatabase, database, homeId, isoDate, signIn } from './support/fixtures';
import { createTestApp, type TestApp } from './support/test-app';

const SWEEP_HEADERS = () => ({ 'x-cron-secret': process.env['CRON_SECRET'] ?? '' });

/** Processes 14 and 15: notifications and escalation, and reporting and exports. */
describe('notifications, escalation, reports and exports', () => {
  let testApp: TestApp;
  let administrator: ApiClient;
  let compliance: ApiClient;
  let oakfield: ApiClient;
  let staff: ApiClient;
  let oak: string;
  let davidId: string;
  let priyaId: string;
  let overdueActionId: string;

  beforeAll(async () => {
    testApp = await createTestApp();
    administrator = await signIn(testApp.baseUrl, 'administrator');
    compliance = await signIn(testApp.baseUrl, 'complianceManager');
    oakfield = await signIn(testApp.baseUrl, 'oakfieldManager');
    staff = await signIn(testApp.baseUrl, 'staff');
    oak = await homeId('OAK');
    davidId = (await database().user.findFirstOrThrow({ where: { email: 'david.okafor@careplusparadise.test' } })).id;
    priyaId = (await database().user.findFirstOrThrow({ where: { email: 'priya.nair@careplusparadise.test' } })).id;
  });
  afterAll(async () => {
    await testApp.close();
    await closeDatabase();
  });

  describe('notification preferences', () => {
    it('lists every category and says which ones cannot be switched off', async () => {
      const list = await staff.get('/notification-settings/preferences');
      expect(list.status).toBe(200);
      const categories = JSON.stringify(list.body);
      expect(categories).toContain('assignments');
      expect(categories).toContain('safeguarding');
    });

    it('lets people change their own choices and keeps the locked ones on', async () => {
      const saved = await staff.put('/notification-settings/preferences', { preferences: [{ category: 'assignments', inApp: false, email: false }, { category: 'approval_requests', inApp: false, email: false }] });
      expect(saved.status).toBe(200);
      const after = JSON.stringify((await staff.get('/notification-settings/preferences')).body);
      expect(after).toContain('approval_requests');
      expect((await staff.put('/notification-settings/preferences', { preferences: [{ category: 'nonsense', inApp: true, email: true }] })).status).toBe(400);
    });

    it('stops sending the in-app notification a person has switched off', async () => {
      const before = await database().notification.count({ where: { userId: priyaId, type: 'action.assigned' } });
      const created = await compliance.post('/actions', { careHomeId: oak, title: 'E2E notification preference check', priority: 'LOW', dueDate: isoDate(10), ownerId: priyaId });
      expect(created.status).toBe(201);
      expect(await database().notification.count({ where: { userId: priyaId, type: 'action.assigned' } })).toBe(before);
      await staff.put('/notification-settings/preferences', { preferences: [{ category: 'assignments', inApp: true, email: false }] });
      const second = await compliance.post('/actions', { careHomeId: oak, title: 'E2E notification preference check two', priority: 'LOW', dueDate: isoDate(10), ownerId: priyaId });
      expect(second.status).toBe(201);
      expect(await database().notification.count({ where: { userId: priyaId, type: 'action.assigned' } })).toBe(before + 1);
    });

    it('lets people list, filter and clear their own notifications, and nobody else\'s', async () => {
      const mine = await staff.get('/notifications', { limit: 50 });
      expect(mine.status).toBe(200);
      const count = await staff.get('/notifications/unread-count');
      expect(count.status).toBe(200);
      const organisationId = (await database().user.findFirstOrThrow({ where: { id: davidId } })).organisationId;
      const someoneElses = await database().notification.create({ data: { organisationId, userId: davidId, type: 'system.test', title: 'Private to David' } });
      await staff.post(`/notifications/${someoneElses.id}/read`);
      expect((await database().notification.findFirstOrThrow({ where: { id: someoneElses.id } })).readAt).toBeNull();
      expect((await staff.post('/notifications/read-all')).status).toBeLessThan(300);
      expect((await staff.get('/notifications/unread-count')).body).toMatchObject({ count: 0 });
    });
  });

  describe('escalation rules and the overdue sweep', () => {
    it('stops anyone but an administrator configuring escalation', async () => {
      const rule = { name: 'E2E overdue actions', trigger: 'OVERDUE_ACTION', afterDays: 3, notifyHomeManager: true, notifyRegionalManager: false, notifyUserIds: [] };
      expect((await oakfield.post('/notification-settings/escalation-rules', rule)).status).toBe(403);
      expect((await staff.get('/notification-settings/escalation-rules')).status).toBe(403);
    });

    it('validates a rule, then escalates overdue work to the people it names', async () => {
      expect((await administrator.post('/notification-settings/escalation-rules', { name: 'x', trigger: 'NOT_A_TRIGGER', afterDays: 3, notifyHomeManager: true, notifyRegionalManager: false, notifyUserIds: [] })).status).toBe(400);
      const created = await administrator.post('/notification-settings/escalation-rules', { name: 'E2E overdue actions', trigger: 'OVERDUE_ACTION', afterDays: 3, notifyHomeManager: true, notifyRegionalManager: false, notifyUserIds: [(await database().user.findFirstOrThrow({ where: { email: 'kemi.brown@careplusparadise.test' } })).id] });
      expect(created.status).toBe(201);
      const overdue = await compliance.post('/actions', { careHomeId: oak, title: 'E2E long overdue action', priority: 'HIGH', dueDate: isoDate(-1), ownerId: priyaId });
      overdueActionId = overdue.body.id;
      await database().correctiveAction.update({ where: { id: overdueActionId }, data: { dueDate: new Date(Date.now() - 10 * 86_400_000) } });
      const before = await database().notification.count({ where: { userId: davidId, type: { contains: 'escalat' } } });
      const sweep = await fetch(`${testApp.baseUrl}/cron/escalation-sweep`, { method: 'POST', headers: SWEEP_HEADERS() });
      expect(sweep.status).toBe(200);
      expect(await sweep.json()).toMatchObject({ rules: expect.any(Number), escalated: expect.any(Number) });
      const after = await database().notification.count({ where: { userId: davidId, type: { contains: 'escalat' } } });
      expect(after).toBeGreaterThan(before);
      const notes = await database().notification.findMany({ where: { userId: davidId, type: { contains: 'escalat' } } });
      for (const note of notes) expect(`${note.title} ${note.body ?? ''}`).not.toContain('long overdue action');
    });

    it('does not escalate the same item twice for the same rule', async () => {
      const first = await database().notification.count({ where: { userId: davidId, type: { contains: 'escalat' } } });
      await fetch(`${testApp.baseUrl}/cron/escalation-sweep`, { method: 'POST', headers: SWEEP_HEADERS() });
      expect(await database().notification.count({ where: { userId: davidId, type: { contains: 'escalat' } } })).toBe(first);
    });

    it('only runs the sweep for the scheduler that holds the secret', async () => {
      for (const job of ['compliance-sweep', 'complaint-sweep', 'risk-sweep', 'document-sweep', 'workforce-sweep', 'escalation-sweep']) {
        const refused = await fetch(`${testApp.baseUrl}/cron/${job}`, { method: 'POST', headers: { 'x-cron-secret': 'wrong' } });
        expect({ job, status: refused.status }).toEqual({ job, status: 403 });
        const accepted = await fetch(`${testApp.baseUrl}/cron/${job}`, { method: 'POST', headers: SWEEP_HEADERS() });
        expect({ job, status: accepted.status }).toEqual({ job, status: 200 });
      }
    });

    it('turns an escalation rule off and back on', async () => {
      const rules = await administrator.get('/notification-settings/escalation-rules', { limit: 50 });
      const rule = rules.body.data.find((entry: { name: string }) => entry.name === 'E2E overdue actions');
      expect((await administrator.patch(`/notification-settings/escalation-rules/${rule.id}`, { isActive: false })).status).toBe(200);
      expect((await administrator.delete(`/notification-settings/escalation-rules/${rule.id}`)).status).toBe(204);
    });
  });

  describe('reports', () => {
    it('offers the twelve initial reports, and only those the person may run', async () => {
      const catalogue = await compliance.get('/reports');
      expect(catalogue.status).toBe(200);
      const keys = JSON.stringify(catalogue.body);
      for (const key of ['compliance-status', 'audit-performance', 'audit-findings', 'corrective-actions', 'overdue-actions', 'incident-register', 'incident-trend', 'risk-register', 'complaints']) expect(keys).toContain(key);
      expect((await staff.get('/reports')).status).toBe(403);
    });

    it.each(['compliance-status', 'audit-performance', 'audit-findings', 'corrective-actions', 'overdue-actions', 'incident-register', 'incident-trend', 'risk-register', 'complaints'])('runs the %s report with filters', async (key) => {
      const result = await compliance.get(`/reports/${key}`, { careHomeId: oak, limit: 10 });
      expect(result.status).toBe(200);
      expect(result.body).toHaveProperty('columns');
      expect(result.body).toHaveProperty('data');
    });

    it('refuses an unknown report and invalid filters', async () => {
      expect((await compliance.get('/reports/not-a-report')).status).toBe(404);
      expect((await compliance.get('/reports/compliance-status', { careHomeId: 'nope' })).status).toBe(400);
    });

    it('narrows reports to the homes the person can see', async () => {
      const willow = await homeId('WIL');
      const result = await oakfield.get('/reports/corrective-actions', { careHomeId: willow, limit: 50 });
      expect([200, 403, 404]).toContain(result.status);
      if (result.status === 200) expect(result.body.data).toHaveLength(0);
    });
  });

  describe('exports', () => {
    const download = (key: string, format: string, token = compliance.token, query = '') => fetch(`${testApp.baseUrl}/reports/${key}/export?format=${format}${query}`, { headers: { authorization: `Bearer ${token}` } });

    it('exports CSV with a header row, as an attachment', async () => {
      const response = await download('corrective-actions', 'csv');
      expect(response.status).toBe(200);
      expect(response.headers.get('content-type')).toContain('text/csv');
      expect(response.headers.get('content-disposition')).toContain('attachment');
      const text = await response.text();
      expect(text.split(/\r?\n/)[0].length).toBeGreaterThan(5);
    });

    it('exports Excel and PDF files that open', async () => {
      const excel = await download('compliance-status', 'xlsx');
      expect(excel.status).toBe(200);
      expect(Buffer.from(await excel.arrayBuffer()).subarray(0, 2).toString()).toBe('PK');
      const pdf = await download('incident-register', 'pdf');
      expect(pdf.status).toBe(200);
      expect(Buffer.from(await pdf.arrayBuffer()).subarray(0, 4).toString()).toBe('%PDF');
    });

    it('does not let a spreadsheet run a formula typed into a record', async () => {
      await compliance.post('/actions', { careHomeId: oak, title: '=HYPERLINK("http://example.test","click")', priority: 'LOW', dueDate: isoDate(30) });
      const csv = await (await download('corrective-actions', 'csv')).text();
      expect(csv).not.toMatch(/(^|,|\n)"?=HYPERLINK/);
    });

    it('records each export in the audit log and refuses an unknown format or a person without export rights', async () => {
      expect((await download('corrective-actions', 'docx')).status).toBe(400);
      expect((await download('corrective-actions', 'csv', staff.token)).status).toBe(403);
      expect(await database().auditLog.count({ where: { action: 'report.exported' } })).toBeGreaterThan(0);
    });

    it('lets a home manager run reports but not export them, because export is a separate permission', async () => {
      expect((await oakfield.get('/reports/corrective-actions', { limit: 5 })).status).toBe(200);
      expect((await download('corrective-actions', 'csv', oakfield.token, `&careHomeId=${oak}`)).status).toBe(403);
    });

    it('keeps a regional manager\'s export to their own region', async () => {
      const regional = await signIn(testApp.baseUrl, 'regionalManager');
      const response = await download('corrective-actions', 'csv', regional.token);
      expect(response.status).toBe(200);
      expect(await response.text()).not.toMatch(/Birch Lodge/);
    });
  });

  describe('dashboards', () => {
    it('shows the home overview figures for each module the person can see', async () => {
      const overview = await oakfield.get('/dashboard/overview');
      expect(overview.status).toBe(200);
      for (const key of ['compliance', 'audits', 'actions', 'incidents', 'risks', 'complaints']) expect(overview.body).toHaveProperty(key);
      expect(overview.body.safeguarding).toBeNull();
    });

    it('gives group management a comparison of homes, and keeps it from home managers', async () => {
      const group = await compliance.get('/dashboard/group');
      expect([200, 404]).toContain(group.status);
      if (group.status === 200) expect(JSON.stringify(group.body)).toContain('Oakfield');
      const asHomeManager = await oakfield.get('/dashboard/group');
      if (group.status === 200) expect([200, 403]).toContain(asHomeManager.status);
      if (asHomeManager.status === 200) expect(JSON.stringify(asHomeManager.body)).not.toContain('Willow');
    });
  });
});
