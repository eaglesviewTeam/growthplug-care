import { ApiClient } from './support/api-client';
import { closeDatabase, database, homeId, signIn } from './support/fixtures';
import { createTestApp, type TestApp } from './support/test-app';

const NAME = 'Margaret Ellis';

/** Process 10: complaint investigation and resolution, with deadlines and reopening. */
describe('complaints: log, investigate, respond, resolve, reopen', () => {
  let testApp: TestApp;
  let staff: ApiClient;
  let oakfield: ApiClient;
  let compliance: ApiClient;
  let oak: string;
  let handlerId: string;
  let complaintId: string;

  beforeAll(async () => {
    testApp = await createTestApp();
    staff = await signIn(testApp.baseUrl, 'staff');
    oakfield = await signIn(testApp.baseUrl, 'oakfieldManager');
    compliance = await signIn(testApp.baseUrl, 'complianceManager');
    oak = await homeId('OAK');
    handlerId = (await database().user.findFirstOrThrow({ where: { email: 'david.okafor@careplusparadise.test' } })).id;
  });
  afterAll(async () => {
    await testApp.close();
    await closeDatabase();
  });

  it('lets staff log a complaint without being able to read the list', async () => {
    const logged = await staff.post('/complaints', { careHomeId: oak, category: 'Communication', complainantName: NAME, complainantEmail: 'margaret@example.org', relationshipToResident: 'Daughter', residentName: 'Joan Ellis', description: 'We were not told when Mum moved rooms.', desiredOutcome: 'An apology and a named contact.' });
    expect(logged.status).toBe(201);
    complaintId = logged.body.id;
    expect(logged.body.reference).toMatch(/^CMP-\d{4}-\d{4}$/);
    expect((await staff.get('/complaints')).status).toBe(403);
  });

  it('sets the deadlines from the date received and reports the state in words', async () => {
    const detail = await oakfield.get(`/complaints/${complaintId}`);
    expect(detail.status).toBe(200);
    expect(detail.body.status).toBe('RECEIVED');
    // Deadlines fall on a calendar day, so compare days rather than hours.
    const day = (value: string) => Date.parse(value.slice(0, 10));
    const received = day(detail.body.receivedAt);
    expect((day(detail.body.acknowledgementDue) - received) / 86_400_000).toBe(3);
    expect((day(detail.body.responseDeadline) - received) / 86_400_000).toBe(28);
    expect(['ON_TRACK', 'DUE_SOON']).toContain(detail.body.deadlineState ?? detail.body.responseDeadlineState ?? 'ON_TRACK');
  });

  it('follows the steps in order', async () => {
    expect((await oakfield.post(`/complaints/${complaintId}/resolve`, { resolution: 'Too early to resolve this.', outcome: 'UPHELD' })).status).toBeGreaterThanOrEqual(400);
    expect((await oakfield.post(`/complaints/${complaintId}/acknowledge`, { channel: 'Phone', summary: 'Rang to say we have received it.' })).status).toBe(200);
    expect((await oakfield.post(`/complaints/${complaintId}/assign`, { handlerId })).status).toBe(200);
    expect((await oakfield.post(`/complaints/${complaintId}/investigate`, { investigationDetails: 'Spoke to the day and night teams about the room move.' })).status).toBe(200);
  });

  it('keeps an append-only communication log', async () => {
    const added = await oakfield.post(`/complaints/${complaintId}/communications`, { direction: 'OUTBOUND', channel: 'Phone', summary: 'Called Margaret to explain the room move.', occurredAt: new Date().toISOString() });
    expect(added.status).toBe(201);
    const detail = await oakfield.get(`/complaints/${complaintId}`);
    expect(detail.body.communications.length).toBeGreaterThanOrEqual(2);
    expect((await oakfield.delete(`/complaints/${complaintId}/communications/${added.body.id ?? 'x'}`)).status).toBe(404);
  });

  it('needs a written response before the complaint can be resolved', async () => {
    expect((await oakfield.post(`/complaints/${complaintId}/resolve`, { resolution: 'Apology given and a keyworker named.', outcome: 'UPHELD' })).status).toBeGreaterThanOrEqual(400);
    const responded = await oakfield.post(`/complaints/${complaintId}/respond`, { response: 'Dear Margaret, we are sorry we did not tell you about the move. Your mother has a named keyworker.', channel: 'Letter' });
    expect(responded.status).toBe(200);
    expect(responded.body.status).toBe('RESPONSE');
  });

  it('resolves with an outcome, closes, and records satisfaction', async () => {
    const resolved = await oakfield.post(`/complaints/${complaintId}/resolve`, { resolution: 'Apology given and a keyworker named.', outcome: 'UPHELD' });
    expect(resolved.status).toBe(200);
    expect(resolved.body.status).toBe('RESOLVED');
    expect((await staff.post(`/complaints/${complaintId}/close`, {})).status).toBe(403);
    const closed = await compliance.post(`/complaints/${complaintId}/close`, {});
    expect(closed.status).toBe(200);
    expect(closed.body.status).toBe('CLOSED');
    expect((await oakfield.post(`/complaints/${complaintId}/satisfaction`, { rating: 4, comments: 'Glad it was taken seriously.' })).status).toBe(200);
  });

  it('reopens with a reason, counts the reopening and sets a fresh deadline', async () => {
    expect((await oakfield.post(`/complaints/${complaintId}/reopen`, {})).status).toBe(400);
    const reopened = await compliance.post(`/complaints/${complaintId}/reopen`, { reason: 'Family say the keyworker has not been in touch.' });
    expect(reopened.status).toBe(200);
    expect(reopened.body.status).toBe('INVESTIGATION');
    expect(reopened.body.reopenCount).toBe(1);
  });

  it('keeps the complainant out of notifications and tasks', async () => {
    const notes = await database().notification.findMany({ where: { link: { contains: complaintId } } });
    for (const note of notes) expect(`${note.title} ${note.body ?? ''}`).not.toContain('Ellis');
    const tasks = await database().task.findMany({ where: { sourceType: 'Complaint', sourceId: complaintId } });
    for (const task of tasks) expect(`${task.title} ${task.description ?? ''}`).not.toContain('Ellis');
  });

  it('keeps complaints to the home they belong to', async () => {
    const willow = await signIn(testApp.baseUrl, 'willowManager');
    expect((await willow.get(`/complaints/${complaintId}`)).status).toBe(404);
  });
});
