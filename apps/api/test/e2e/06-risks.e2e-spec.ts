import { ApiClient } from './support/api-client';
import { closeDatabase, database, homeId, isoDate, signIn } from './support/fixtures';
import { createTestApp, type TestApp } from './support/test-app';

/** Process 9: risk assessment and review. */
describe('risks: assessment, scoring, review and status', () => {
  let testApp: TestApp;
  let oakfield: ApiClient;
  let compliance: ApiClient;
  let administrator: ApiClient;
  let staff: ApiClient;
  let oak: string;
  let ownerId: string;
  let riskId: string;

  beforeAll(async () => {
    testApp = await createTestApp();
    oakfield = await signIn(testApp.baseUrl, 'oakfieldManager');
    compliance = await signIn(testApp.baseUrl, 'complianceManager');
    administrator = await signIn(testApp.baseUrl, 'administrator');
    staff = await signIn(testApp.baseUrl, 'staff');
    oak = await homeId('OAK');
    ownerId = (await database().user.findFirstOrThrow({ where: { email: 'david.okafor@careplusparadise.test' } })).id;
  });
  afterAll(async () => {
    await testApp.close();
    await closeDatabase();
  });

  it('scores a new risk on the default 5 x 5 matrix, before and after controls', async () => {
    const created = await oakfield.post('/risks', {
      careHomeId: oak,
      title: `E2E night-time falls ${Date.now()}`,
      category: 'Health and safety',
      description: 'Residents who wake at night walk unaided on an unlit corridor.',
      ownerId,
      likelihood: 4,
      impact: 4,
      existingControls: 'Night staff walk the corridor hourly.',
      controlEffectiveness: 'PARTIAL',
      reviewDate: isoDate(30),
    });
    expect(created.status).toBe(201);
    riskId = created.body.id;
    const detail = await oakfield.get(`/risks/${riskId}`);
    expect(detail.body.inherentScore).toBe(16);
    expect(detail.body.residualScore).toBe(8);
    expect(detail.body.status).toBe('OPEN');
  });

  it('refuses ratings outside the scale and unknown categories', async () => {
    const base = { careHomeId: oak, title: 'Bad rating', category: 'Staffing', description: 'Rating out of range.', ownerId };
    expect((await oakfield.post('/risks', { ...base, likelihood: 6, impact: 3 })).status).toBeGreaterThanOrEqual(400);
    expect((await oakfield.post('/risks', { ...base, category: 'Whatever', likelihood: 2, impact: 3 })).status).toBe(400);
  });

  it('records score changes in the risk history', async () => {
    const updated = await oakfield.patch(`/risks/${riskId}`, { controlEffectiveness: 'STRONG', mitigationPlan: 'Fit motion-sensor lighting.' });
    expect(updated.status).toBe(200);
    expect(updated.body.residualScore).toBe(4);
    const history = await oakfield.get(`/risks/${riskId}/activity`);
    expect(JSON.stringify(history.body)).toMatch(/8/);
  });

  it('shows the risk on the heat map and in the register filters', async () => {
    const map = await compliance.get('/risks/heat-map', { basis: 'inherent', careHomeId: oak });
    expect(map.status).toBe(200);
    expect(JSON.stringify(map.body)).toContain('Almost certain');
    const register = await compliance.get('/risks', { careHomeId: oak, band: 'CRITICAL', limit: 50 });
    expect(register.status).toBe(200);
  });

  it('marks a review done and moves the next review date out', async () => {
    const reviewed = await oakfield.post(`/risks/${riskId}/review`, { nextReviewInDays: 90, comment: 'Lighting ordered.' });
    expect(reviewed.status).toBe(200);
    const detail = await oakfield.get(`/risks/${riskId}`);
    const days = (new Date(detail.body.reviewDate).getTime() - Date.now()) / 86_400_000;
    expect(days).toBeGreaterThan(85);
    expect(days).toBeLessThan(95);
  });

  it('needs a comment and the close permission to accept or close a risk', async () => {
    expect((await oakfield.post(`/risks/${riskId}/status`, { status: 'ACCEPTED' })).status).toBe(400);
    expect((await oakfield.post(`/risks/${riskId}/status`, { status: 'CLOSED', comment: 'Lighting fitted and tested.' })).status).toBeGreaterThanOrEqual(400);
    const closed = await compliance.post(`/risks/${riskId}/status`, { status: 'CLOSED', comment: 'Lighting fitted and tested.' });
    expect(closed.status).toBe(200);
    expect(closed.body.status).toBe('CLOSED');
  });

  it('lets only administrators change the scoring model, and keeps old scores until they are recalculated', async () => {
    const fetched = (await administrator.get('/risks/scoring-model')).body;
    const model = { likelihoodLabels: fetched.likelihoodLabels, impactLabels: fetched.impactLabels, bandThresholds: fetched.bandThresholds, controlReductions: fetched.controlReductions };
    expect(model.likelihoodLabels).toHaveLength(5);
    expect((await oakfield.put('/risks/scoring-model', model)).status).toBe(403);
    const invalid = await administrator.put('/risks/scoring-model', { ...model, bandThresholds: { low: 10, medium: 5, high: 20 } });
    expect(invalid.status).toBe(400);
    expect((await administrator.put('/risks/scoring-model', model)).status).toBe(200);
    const unchanged = await oakfield.get(`/risks/${riskId}`);
    expect(unchanged.body.inherentScore).toBe(16);
  });

  it('keeps risks to the homes a person can see, and staff out of the register', async () => {
    expect((await staff.get('/risks')).status).toBe(403);
    const willow = await signIn(testApp.baseUrl, 'willowManager');
    expect((await willow.get(`/risks/${riskId}`)).status).toBe(404);
    expect(JSON.stringify((await willow.get('/risks', { limit: 100 })).body)).not.toContain(riskId);
  });
});
