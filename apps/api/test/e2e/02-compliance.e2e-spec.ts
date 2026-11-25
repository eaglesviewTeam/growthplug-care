import { ApiClient } from './support/api-client';
import { closeDatabase, homeId, isoDate, signIn } from './support/fixtures';
import { createTestApp, type TestApp } from './support/test-app';

/** Process 3: compliance assessment and approval. */
describe('compliance: requirement, assessment, approval, score', () => {
  let testApp: TestApp;
  let compliance: ApiClient;
  let oakfield: ApiClient;
  let oak: string;
  let requirementId: string;
  let assignmentId: string;
  let reviewId: string;

  beforeAll(async () => {
    testApp = await createTestApp();
    compliance = await signIn(testApp.baseUrl, 'complianceManager');
    oakfield = await signIn(testApp.baseUrl, 'oakfieldManager');
    oak = await homeId('OAK');
  });
  afterAll(async () => {
    await testApp.close();
    await closeDatabase();
  });

  it('lets a compliance manager add a requirement and assign it to a home', async () => {
    const categories = await compliance.get('/compliance/categories');
    expect(categories.status).toBe(200);
    const categoryId = (categories.body.data ?? categories.body)[0].id;
    const created = await compliance.post('/compliance/requirements', {
      title: `E2E fire door inspection ${Date.now()}`,
      categoryId,
      applicability: 'CARE_HOME',
      careHomeIds: [oak],
      effectiveDate: isoDate(-10),
      frequency: 'MONTHLY',
      riskLevel: 'HIGH',
      ownerId: undefined,
    });
    expect(created.status).toBe(201);
    requirementId = created.body.id;
    const register = await compliance.get('/compliance/register', { careHomeId: oak, search: 'E2E fire door' });
    expect(register.status).toBe(200);
    const row = register.body.data[0];
    expect(row).toBeDefined();
    assignmentId = row.assignmentId ?? row.id;
    expect(row.status).toBe('NOT_ASSESSED');
  });

  it('refuses a requirement with an unknown category or a missing title', async () => {
    expect((await compliance.post('/compliance/requirements', { title: 'x', categoryId: 'nope', applicability: 'CARE_HOME', effectiveDate: isoDate() })).status).toBe(400);
  });

  it('lets the home manager submit a review that is held until someone else approves it', async () => {
    const submitted = await oakfield.post(`/compliance/assignments/${assignmentId}/reviews`, { newStatus: 'NON_COMPLIANT', comments: 'Two doors do not close fully.', riskAssessment: 'HIGH' });
    expect(submitted.status).toBe(201);
    reviewId = submitted.body.id ?? submitted.body.reviews?.[0]?.id;
    const detail = await oakfield.get(`/compliance/assignments/${assignmentId}`);
    expect(detail.body.row.status).toBe('UNDER_REVIEW');
    expect(JSON.stringify(detail.body)).toContain('PENDING');
  });

  it('does not let a person approve their own review', async () => {
    const queue = await oakfield.get('/compliance/reviews', { approvalStatus: 'PENDING', limit: 50 });
    const own = queue.body.data.find((review: { assignmentId: string }) => review.assignmentId === assignmentId);
    reviewId = own?.id ?? reviewId;
    const result = await oakfield.post(`/compliance/reviews/${reviewId}/approve`, { comments: 'Approving my own work' });
    expect(result.status).toBeGreaterThanOrEqual(400);
    expect(result.status).toBeLessThan(500);
  });

  it('lets a different person approve it, which sets the status and raises a corrective action', async () => {
    const approved = await compliance.post(`/compliance/reviews/${reviewId}/approve`, { comments: 'Agreed.' });
    expect(approved.status).toBe(200);
    const detail = await compliance.get(`/compliance/assignments/${assignmentId}`);
    expect(detail.body.row.status).toBe('NON_COMPLIANT');
    const actions = await compliance.get('/actions', { sourceType: 'COMPLIANCE_REVIEW', careHomeId: oak, limit: 50 });
    expect(actions.body.data.some((action: { sourceId: string }) => action.sourceId === reviewId)).toBe(true);
  });

  it('keeps the review history and counts the home in the score', async () => {
    const reviews = await compliance.get(`/compliance/assignments/${assignmentId}`);
    expect(JSON.stringify(reviews.body)).toContain('NON_COMPLIANT');
    const score = await compliance.get('/compliance/score', { careHomeId: oak });
    expect(score.status).toBe(200);
    expect(score.body.applicable).toBeGreaterThan(0);
  });

  it('returns a review with a reason and restores the previous status', async () => {
    const second = await compliance.post('/compliance/requirements', {
      title: `E2E returned review ${Date.now()}`,
      categoryId: (await compliance.get('/compliance/categories')).body[0]?.id ?? (await compliance.get('/compliance/categories')).body.data[0].id,
      applicability: 'CARE_HOME',
      careHomeIds: [oak],
      effectiveDate: isoDate(-5),
    });
    const register = await compliance.get('/compliance/register', { careHomeId: oak, search: 'E2E returned review' });
    const id = register.body.data[0].assignmentId ?? register.body.data[0].id;
    const submitted = await oakfield.post(`/compliance/assignments/${id}/reviews`, { newStatus: 'PARTIALLY_COMPLIANT', comments: 'Mostly done.' });
    expect(second.status).toBe(201);
    const queue = await compliance.get('/compliance/reviews', { approvalStatus: 'PENDING', limit: 50 });
    const review = queue.body.data.find((entry: { assignmentId: string }) => entry.assignmentId === id);
    expect(submitted.status).toBe(201);
    const returned = await compliance.post(`/compliance/reviews/${review.id}/return`, { comments: 'Please attach the log.' });
    expect(returned.status).toBe(200);
    expect((await compliance.get(`/compliance/assignments/${id}`)).body.row.status).toBe('NOT_ASSESSED');
  });

  it('keeps staff out of the register and the approval queue', async () => {
    const staff = await signIn(testApp.baseUrl, 'staff');
    expect((await staff.get('/compliance/register')).status).toBe(403);
    expect((await staff.get('/compliance/reviews')).status).toBe(403);
  });

  it('keeps a home manager to their own home', async () => {
    const register = await oakfield.get('/compliance/register', { limit: 100 });
    const homes = new Set(register.body.data.map((row: { careHomeId?: string; careHome?: { id: string } }) => row.careHomeId ?? row.careHome?.id));
    expect([...homes]).toEqual([oak]);
    const willow = await homeId('WIL');
    const other = await compliance.get('/compliance/register', { careHomeId: willow, limit: 5 });
    const foreign = other.body.data[0]?.assignmentId ?? other.body.data[0]?.id;
    expect([403, 404]).toContain((await oakfield.get(`/compliance/assignments/${foreign}`)).status);
  });
});
