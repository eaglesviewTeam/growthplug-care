import { ApiClient } from './support/api-client';
import { closeDatabase, database, homeId, signIn } from './support/fixtures';
import { createTestApp, type TestApp } from './support/test-app';

/** Process 7: incident reporting, triage, investigation, review, actions and closure, with escalation. */
describe('incidents: report, escalate, investigate, close', () => {
  let testApp: TestApp;
  let staff: ApiClient;
  let oakfield: ApiClient;
  let compliance: ApiClient;
  let administrator: ApiClient;
  let oak: string;
  let categoryId: string;
  let investigatorId: string;
  let incidentId: string;
  let criticalId: string;

  beforeAll(async () => {
    testApp = await createTestApp();
    staff = await signIn(testApp.baseUrl, 'staff');
    oakfield = await signIn(testApp.baseUrl, 'oakfieldManager');
    compliance = await signIn(testApp.baseUrl, 'complianceManager');
    administrator = await signIn(testApp.baseUrl, 'administrator');
    oak = await homeId('OAK');
    investigatorId = (await database().user.findFirstOrThrow({ where: { email: 'david.okafor@careplusparadise.test' } })).id;
    categoryId = (await oakfield.get('/incidents/categories')).body.find((category: { name: string }) => category.name === 'Falls').id;
  });
  afterAll(async () => {
    await testApp.close();
    await closeDatabase();
  });

  const report = (client: ApiClient, severity: string, title: string) =>
    client.post('/incidents', { careHomeId: oak, categoryId, kind: 'ACCIDENT', title, incidentAt: new Date(Date.now() - 3_600_000).toISOString(), location: 'Room 4', description: 'A resident slipped near the bathroom door.', severity, peopleInvolved: [{ name: 'Resident A', type: 'RESIDENT' }] });

  it('lets any staff member report, but only confirms the reference back', async () => {
    const reported = await report(staff, 'MEDIUM', `E2E fall ${Date.now()}`);
    expect(reported.status).toBe(201);
    expect(reported.body.reference).toMatch(/^INC-\d{4}-\d{4}$/);
    incidentId = reported.body.id;
    expect((await staff.get('/incidents')).status).toBe(403);
  });

  it('shows the report to the home manager as REPORTED with the reporter recorded', async () => {
    const detail = await oakfield.get(`/incidents/${incidentId}`);
    expect(detail.status).toBe(200);
    expect(detail.body.status).toBe('REPORTED');
    expect(JSON.stringify(detail.body)).toContain('Priya Nair');
  });

  it('refuses a report with a missing category or severity', async () => {
    expect((await oakfield.post('/incidents', { careHomeId: oak, title: 'No category', incidentAt: new Date().toISOString(), description: 'x', severity: 'LOW' })).status).toBe(400);
  });

  it('will not triage without an investigator, and the workflow cannot skip steps', async () => {
    expect((await oakfield.post(`/incidents/${incidentId}/investigation`, { findings: 'Early', rootCause: 'Early' })).status).toBeGreaterThanOrEqual(400);
    expect((await oakfield.post(`/incidents/${incidentId}/start-triage`)).status).toBe(200);
    expect((await oakfield.post(`/incidents/${incidentId}/triage`, { severity: 'MEDIUM' })).status).toBe(400);
  });

  it('moves through triage to investigation and then review', async () => {
    const triaged = await oakfield.post(`/incidents/${incidentId}/triage`, { severity: 'MEDIUM', investigatorId, severityConfirmed: true, notes: 'Standard investigation.' });
    expect(triaged.status).toBe(200);
    expect(triaged.body.status).toBe('INVESTIGATION');
    const submitted = await oakfield.post(`/incidents/${incidentId}/investigation`, { findings: 'Floor was wet after cleaning; no sign was out.', rootCause: 'No wet-floor signage routine.', lessonsLearned: 'Put signs out every time.' });
    expect(submitted.status).toBe(200);
    expect(submitted.body.status).toBe('REVIEW');
  });

  it('does not let the investigator review or close their own investigation', async () => {
    expect((await oakfield.post(`/incidents/${incidentId}/review`, { decision: 'APPROVE' })).status).toBeGreaterThanOrEqual(400);
  });

  it('lets someone else send it back, then approve it and raise an action', async () => {
    const returned = await compliance.post(`/incidents/${incidentId}/review`, { decision: 'RETURN', comments: 'Say who signed off the cleaning.' });
    expect(returned.status).toBe(200);
    expect(returned.body.status).toBe('INVESTIGATION');
    await oakfield.post(`/incidents/${incidentId}/investigation`, { findings: 'Floor wet after cleaning; the cleaner (J. Smith) put no sign out.', rootCause: 'No wet-floor signage routine.' });
    const approved = await compliance.post(`/incidents/${incidentId}/review`, { decision: 'APPROVE', raiseAction: { title: 'Introduce a wet-floor signage routine' } });
    expect(approved.status).toBe(200);
    expect(approved.body.status).toBe('ACTION_MANAGEMENT');
  });

  it('will not close while a linked corrective action is still open', async () => {
    const result = await compliance.post(`/incidents/${incidentId}/close`, { comments: 'Done' });
    expect([400, 409]).toContain(result.status);
    const actions = await compliance.get('/actions', { sourceType: 'INCIDENT', sourceId: incidentId });
    expect(actions.body.data).toHaveLength(1);
    expect((await compliance.get(`/actions/${actions.body.data[0].id}`)).body.sourceLink).toContain('/incidents/detail/');
  });

  it('closes once the action is verified and closed, with the closure approved by someone other than the investigator', async () => {
    const actions = await compliance.get('/actions', { sourceType: 'INCIDENT', sourceId: incidentId });
    const actionId = actions.body.data[0].id;
    expect((await compliance.post(`/actions/${actionId}/assign`, { ownerId: investigatorId })).status).toBe(200);
    expect((await oakfield.post(`/actions/${actionId}/submit`, { notes: 'Routine and signs in place.' })).status).toBe(200);
    expect((await compliance.post(`/actions/${actionId}/verify`, { close: true })).status).toBe(200);
    const closed = await compliance.post(`/incidents/${incidentId}/close`, { comments: 'Investigation complete and actions done.' });
    expect(closed.status).toBe(200);
    expect(closed.body.status).toBe('CLOSED');
  });

  describe('critical incidents trigger escalation', () => {
    it('notifies the home manager and the people who can close incidents, with text that carries no detail', async () => {
      const before = await database().notification.count({ where: { userId: investigatorId } });
      const reported = await report(staff, 'CRITICAL', `E2E critical ${Date.now()}`);
      expect(reported.status).toBe(201);
      criticalId = reported.body.id;
      const notes = await database().notification.findMany({ where: { userId: investigatorId }, orderBy: { createdAt: 'desc' }, take: 5 });
      expect(notes.length).toBeGreaterThan(before - before);
      const urgent = notes.find((note) => (note.link ?? '').includes(criticalId));
      expect(urgent).toBeDefined();
      expect(`${urgent?.title} ${urgent?.body ?? ''}`).not.toContain('slipped');
      expect(`${urgent?.title} ${urgent?.body ?? ''}`).not.toContain('Resident A');
    });

    it('marks the incident as escalated and creates a triage task', async () => {
      const detail = await oakfield.get(`/incidents/${criticalId}`);
      expect(detail.body.escalatedAt ?? detail.body.escalated).toBeTruthy();
      const tasks = await database().task.findMany({ where: { sourceType: 'Incident', sourceId: criticalId } });
      expect(tasks.length).toBeGreaterThan(0);
    });

    it('lets an administrator change who is told, and nobody else', async () => {
      const rule = { name: 'E2E high severity', minimumSeverity: 'HIGH', notifyHomeManager: true };
      expect((await oakfield.post('/incidents/escalation-rules', rule)).status).toBe(403);
      const created = await administrator.post('/incidents/escalation-rules', rule);
      expect(created.status).toBe(201);
      expect((await administrator.delete(`/incidents/escalation-rules/${created.body.id}`)).status).toBe(204);
    });
  });

  it('keeps one home from seeing another home\'s incidents', async () => {
    const willow = await signIn(testApp.baseUrl, 'willowManager');
    expect((await willow.get(`/incidents/${incidentId}`)).status).toBe(404);
    const listed = await willow.get('/incidents', { limit: 100 });
    expect(JSON.stringify(listed.body)).not.toContain(incidentId);
  });
});
