import { ApiClient } from './support/api-client';
import { closeDatabase, database, ensureSecondOrganisation, homeId, isoDate, signIn } from './support/fixtures';
import { createTestApp, type TestApp } from './support/test-app';

const RUN = Date.now().toString().slice(-6);

/** Phase 8: evidence classification, improvement plans and management reports, all with no network and no API key. */
describe('intelligence: classification, improvement plans, management reports', () => {
  let testApp: TestApp;
  let administrator: ApiClient;
  let compliance: ApiClient;
  let oakfield: ApiClient;
  let staff: ApiClient;
  let oak: string;

  beforeAll(async () => {
    expect(process.env['ANTHROPIC_API_KEY'] ?? '').toBe('');
    testApp = await createTestApp();
    administrator = await signIn(testApp.baseUrl, 'administrator');
    compliance = await signIn(testApp.baseUrl, 'complianceManager');
    oakfield = await signIn(testApp.baseUrl, 'oakfieldManager');
    staff = await signIn(testApp.baseUrl, 'staff');
    oak = await homeId('OAK');
  });
  afterAll(async () => {
    await testApp.close();
    await closeDatabase();
  });

  it('runs in rule-based mode when no key is configured', async () => {
    const capabilities = await compliance.get('/intelligence/capabilities');
    expect(capabilities.status).toBe(200);
    expect(capabilities.body.provider).toBe('rules');
    expect((await staff.get('/intelligence/capabilities')).status).toBe(403);
  });

  describe('evidence classification', () => {
    let evidenceId: string;
    let classificationId: string;
    let restrictedId: string;

    it('suggests a category from the file name and title, without changing the evidence', async () => {
      const upload = await oakfield.upload('/evidence', { title: `Fire risk assessment ${RUN}`, careHomeId: oak }, { name: `fire-risk-assessment-${RUN}.txt`, content: 'Annual fire risk assessment for the home.', type: 'text/plain' });
      expect(upload.status).toBe(201);
      evidenceId = upload.body.id;
      const suggested = await compliance.post(`/intelligence/evidence/classify/${evidenceId}`);
      expect([200, 201]).toContain(suggested.status);
      classificationId = suggested.body.id;
      expect(suggested.body.status).toBe('SUGGESTED');
      expect(suggested.body.provider).toBe('rules');
      expect(suggested.body.confidence).toBeGreaterThanOrEqual(0);
      expect(suggested.body.confidence).toBeLessThanOrEqual(1);
      const row = await database().evidence.findFirstOrThrow({ where: { id: evidenceId } });
      expect(row.category).toBe(upload.body.category ?? null);
    });

    it('lists suggestions for people who can edit evidence, and not for staff', async () => {
      const list = await compliance.get('/intelligence/evidence', { limit: 100 });
      expect(list.status).toBe(200);
      expect(JSON.stringify(list.body)).toContain(classificationId);
      expect((await staff.get('/intelligence/evidence')).status).toBe(403);
      expect((await staff.post(`/intelligence/evidence/${classificationId}/accept`, {})).status).toBe(403);
    });

    it('applies a suggestion only when a person accepts it, once', async () => {
      const accepted = await compliance.post(`/intelligence/evidence/${classificationId}/accept`, { category: 'Health and safety', title: `Fire risk assessment (checked) ${RUN}` });
      expect([200, 201]).toContain(accepted.status);
      const row = await database().evidence.findFirstOrThrow({ where: { id: evidenceId } });
      expect(row.category).toBe('Health and safety');
      expect(row.title).toContain('(checked)');
      expect((await compliance.post(`/intelligence/evidence/${classificationId}/accept`, {})).status).toBe(409);
      expect((await compliance.post(`/intelligence/evidence/${classificationId}/reject`, {})).status).toBe(409);
    });

    it('can reject a suggestion and leave the evidence alone', async () => {
      const upload = await oakfield.upload('/evidence', { title: `Gas safety certificate ${RUN}`, careHomeId: oak }, { name: `gas-safety-${RUN}.txt`, content: 'Gas safety certificate.', type: 'text/plain' });
      const suggestion = await compliance.post(`/intelligence/evidence/classify/${upload.body.id}`);
      const before = await database().evidence.findFirstOrThrow({ where: { id: upload.body.id } });
      expect([200, 201]).toContain((await compliance.post(`/intelligence/evidence/${suggestion.body.id}/reject`, {})).status);
      const after = await database().evidence.findFirstOrThrow({ where: { id: upload.body.id } });
      expect(after.category).toBe(before.category);
      expect(after.title).toBe(before.title);
    });

    it('never classifies files attached to restricted records', async () => {
      const resident = await database().resident.findFirstOrThrow({ where: { careHomeId: oak } });
      const upload = await administrator.upload('/evidence', { title: 'Admission paperwork', linkedEntityType: 'Resident', linkedEntityId: resident.id }, { name: 'admission-paperwork.txt', content: 'confidential', type: 'text/plain' });
      expect(upload.status).toBe(201);
      restrictedId = upload.body.id;
      expect((await compliance.post(`/intelligence/evidence/classify/${restrictedId}`)).status).toBe(400);
      expect(await database().evidenceClassification.count({ where: { evidenceId: restrictedId } })).toBe(0);
    });
  });

  describe('improvement plans', () => {
    let planId: string;

    it('generates a plan from chosen inputs using fixed wording, with no language model', async () => {
      const generated = await compliance.post('/intelligence/plans/generate', { careHomeId: oak, title: `E2E improvement plan ${RUN}`, inputs: ['OVERDUE_ACTIONS', 'COMPLIANCE_GAPS', 'INCIDENT_THEMES'] });
      expect(generated.status).toBe(200);
      planId = generated.body.id ?? generated.body.plan?.id;
      expect(planId).toBeDefined();
      const detail = await compliance.get(`/intelligence/plans/${planId}`);
      expect(detail.body.status).toBe('DRAFT');
      expect(detail.body.content.objective.length).toBeGreaterThan(10);
      expect(Array.isArray(detail.body.content.steps)).toBe(true);
      expect(detail.body.content.steps.length).toBeGreaterThan(0);
      expect(detail.body.content.successMeasures.length).toBeGreaterThan(0);
    });

    it('uses counts for incident and complaint themes, never names or descriptions', async () => {
      const detail = await compliance.get(`/intelligence/plans/${planId}`);
      const text = JSON.stringify(detail.body.content);
      for (const forbidden of ['Zephyrine', 'Margaret Ellis', 'Penicillin']) expect(text).not.toContain(forbidden);
    });

    it('refuses unknown inputs and an empty list of inputs', async () => {
      expect((await compliance.post('/intelligence/plans/generate', { inputs: ['READ_ALL_MINDS'] })).status).toBe(400);
      expect((await compliance.post('/intelligence/plans/generate', { inputs: [] })).status).toBe(400);
    });

    it('is approved by someone other than its creator, then started, and creates actions from steps once', async () => {
      expect((await compliance.post(`/intelligence/plans/${planId}/approve`)).status).toBeGreaterThanOrEqual(400);
      expect((await compliance.post(`/intelligence/plans/${planId}/create-actions`, { stepIndexes: [0] })).status).toBe(409);
      expect([200, 201]).toContain((await administrator.post(`/intelligence/plans/${planId}/approve`)).status);
      expect([200, 201]).toContain((await administrator.post(`/intelligence/plans/${planId}/start`)).status);
      const actions = await administrator.post(`/intelligence/plans/${planId}/create-actions`, { stepIndexes: [0], careHomeId: oak });
      expect([200, 201]).toContain(actions.status);
      expect((await administrator.post(`/intelligence/plans/${planId}/create-actions`, { stepIndexes: [0], careHomeId: oak })).status).toBe(400);
    });

    it('cannot be edited once finished, and is limited to people with the insight permission', async () => {
      expect([200, 201]).toContain((await administrator.post(`/intelligence/plans/${planId}/complete`)).status);
      expect((await administrator.patch(`/intelligence/plans/${planId}`, { title: 'Changed after finishing' })).status).toBe(409);
      expect((await staff.get('/intelligence/plans')).status).toBe(403);
      expect((await staff.post('/intelligence/plans/generate', { inputs: ['INSIGHTS'] })).status).toBe(403);
    });
  });

  describe('management reports', () => {
    it('drafts a report in template mode with figures, references and a draft marker', async () => {
      const draft = await compliance.post('/intelligence/reports/draft', { reportKey: 'compliance-summary', period: 'last-quarter', careHomeId: oak });
      expect([200, 201]).toContain(draft.status);
      expect(draft.body.provider).toBe('template');
      expect(draft.body.draft).toBe(true);
      expect(draft.body.sections.length).toBeGreaterThan(0);
      expect(draft.body.references.every((reference: { link: string }) => reference.link.startsWith('/'))).toBe(true);
      expect(draft.body.remainingToday).toBeGreaterThanOrEqual(0);
    });

    it('refuses an unknown report or period and limits reports to people who may see the figures', async () => {
      expect((await compliance.post('/intelligence/reports/draft', { reportKey: 'secrets', period: 'last-quarter' })).status).toBe(400);
      expect((await compliance.post('/intelligence/reports/draft', { reportKey: 'compliance-summary', period: 'forever' })).status).toBe(400);
      expect((await staff.post('/intelligence/reports/draft', { reportKey: 'compliance-summary', period: 'last-quarter' })).status).toBe(403);
      // A home manager may draft it, but only from the figures for their own home.
      const homeDraft = await oakfield.post('/intelligence/reports/draft', { reportKey: 'group-overview', period: 'last-quarter' });
      expect(homeDraft.status).toBe(200);
      expect(JSON.stringify(homeDraft.body)).not.toMatch(/Willow Court|Elm Grove/);
    });

    it('never puts safeguarding or resident detail into a draft', async () => {
      const draft = await administrator.post('/intelligence/reports/draft', { reportKey: 'monthly-management', period: 'last-30-days' });
      expect([200, 201]).toContain(draft.status);
      const text = JSON.stringify(draft.body);
      const resident = await database().resident.findFirstOrThrow({ where: { careHomeId: oak } });
      expect(text).not.toContain(resident.lastName);
      expect(text).not.toMatch(/Demonstration data: a carer/);
      expect(draft.body.references.some((reference: { link: string }) => reference.link.includes('/safeguarding/detail'))).toBe(false);
    });

    it('renders a PDF of an edited draft, and refuses a draft that is too large', async () => {
      const draft = (await compliance.post('/intelligence/reports/draft', { reportKey: 'compliance-summary', period: 'year-to-date' })).body;
      const response = await fetch(`${testApp.baseUrl}/intelligence/reports/pdf`, { method: 'POST', headers: { authorization: `Bearer ${compliance.token}`, 'content-type': 'application/json' }, body: JSON.stringify({ title: draft.title, scopeLabel: draft.scopeLabel, sections: draft.sections, references: draft.references }) });
      expect([200, 201]).toContain(response.status);
      // The PDF is returned as base64 inside JSON.
      const body = await response.json();
      expect(body.fileName).toMatch(/\.pdf$/);
      expect(Buffer.from(body.contentBase64, 'base64').subarray(0, 4).toString()).toBe('%PDF');
      const tooMany = await compliance.post('/intelligence/reports/pdf', { title: 'Too many', scopeLabel: 'x', sections: Array.from({ length: 30 }, () => ({ heading: 'h', body: 'b', figures: [] })), references: [] });
      expect(tooMany.status).toBe(400);
    });
  });

  describe('regulatory updates', () => {
    it('lets insight users record an update and mark it, and keeps staff out', async () => {
      const created = await administrator.post('/intelligence/regulatory', { title: `E2E regulation change ${RUN}`, source: 'CQC', summary: 'Providers must record fridge temperatures daily.', effectiveDate: isoDate(60) });
      expect(created.status).toBe(201);
      expect((await staff.get('/intelligence/regulatory')).status).toBe(403);
      expect((await administrator.post(`/intelligence/regulatory/${created.body.id}/status`, { status: 'REVIEWED', comments: 'Read.' })).status).toBeLessThan(300);
      expect((await administrator.post(`/intelligence/regulatory/${created.body.id}/status`, { status: 'NONSENSE' })).status).toBe(400);
    });
  });

  describe('a second organisation', () => {
    it('cannot read or change classifications, plans or regulatory updates', async () => {
      const { administrator: birch } = await ensureSecondOrganisation(testApp.baseUrl);
      const db = database();
      const classification = await db.evidenceClassification.findFirstOrThrow({ where: {} });
      const plan = await db.improvementPlan.findFirstOrThrow({ where: {} });
      const attempts = await Promise.all([
        birch.post(`/intelligence/evidence/classify/${classification.evidenceId}`),
        birch.post(`/intelligence/evidence/${classification.id}/accept`, {}),
        birch.post(`/intelligence/evidence/${classification.id}/reject`, {}),
        birch.get(`/intelligence/plans/${plan.id}`),
        birch.patch(`/intelligence/plans/${plan.id}`, { title: 'Hijack' }),
        birch.post(`/intelligence/plans/${plan.id}/approve`),
        birch.post(`/intelligence/plans/${plan.id}/create-actions`, { stepIndexes: [0], careHomeId: oak }),
        birch.post('/intelligence/plans/generate', { careHomeId: oak, inputs: ['INSIGHTS'] }),
        birch.post('/intelligence/reports/draft', { reportKey: 'compliance-summary', period: 'last-quarter', careHomeId: oak }),
      ]);
      for (const attempt of attempts) expect([400, 403, 404]).toContain(attempt.status);
      for (const path of ['/intelligence/evidence', '/intelligence/plans', '/intelligence/regulatory']) {
        expect(JSON.stringify((await birch.get(path, { limit: 100 })).body)).not.toMatch(new RegExp(`${classification.id}|${plan.id}`));
      }
      expect((await db.improvementPlan.findFirstOrThrow({ where: { id: plan.id } })).title).not.toBe('Hijack');
    });
  });
});
