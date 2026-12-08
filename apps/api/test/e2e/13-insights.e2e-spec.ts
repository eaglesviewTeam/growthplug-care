import { ApiClient } from './support/api-client';
import { closeDatabase, database, homeId, personWithPermissions, signIn } from './support/fixtures';
import { createTestApp, type TestApp } from './support/test-app';

const DAY = 86_400_000;
const stamp = Date.now();

/** Phase 8: insights are advice, visible only to people who can see the records behind them, and never act on their own. */
describe('insights: generation, visibility, lifecycle and benchmarks', () => {
  let testApp: TestApp;
  let administrator: ApiClient;
  let oakfield: ApiClient;
  let willow: ApiClient;
  let staff: ApiClient;
  let viewerWithoutIncidents: ApiClient;
  let oak: string;
  let organisationId: string;
  let categoryId: string;
  const created: { incidents: string[]; cases: string[] } = { incidents: [], cases: [] };

  async function addIncidents(count: number, tag: string) {
    for (let index = 0; index < count; index++) {
      const row = await database().incident.create({
        data: {
          organisationId, careHomeId: oak, reference: `INC-E2E-${tag}-${stamp}-${index}`, categoryId, title: 'E2E incident', incidentAt: new Date(Date.now() - (index + 1) * DAY), description: 'E2E', reporterId: (await database().user.findFirstOrThrow({ where: { email: 'priya.nair@careplusparadise.test' } })).id,
        },
      });
      created.incidents.push(row.id);
    }
  }
  const insightTitles = async (client: ApiClient) => (await client.get('/insights', { status: 'ALL', limit: 100 })).body.data.map((row: { title: string }) => row.title) as string[];

  beforeAll(async () => {
    testApp = await createTestApp();
    administrator = await signIn(testApp.baseUrl, 'administrator');
    oakfield = await signIn(testApp.baseUrl, 'oakfieldManager');
    willow = await signIn(testApp.baseUrl, 'willowManager');
    staff = await signIn(testApp.baseUrl, 'staff');
    viewerWithoutIncidents = await personWithPermissions(testApp.baseUrl, administrator, { key: 'insightviewer', permissions: ['insight:view', 'dashboard:view'], homeCode: 'OAK' });
    oak = await homeId('OAK');
    organisationId = (await database().careHome.findFirstOrThrow({ where: { id: oak } })).organisationId;
    categoryId = (await database().incidentCategory.findFirstOrThrow({ where: { organisationId, name: 'Falls' } })).id;
  });
  afterAll(async () => {
    await database().incident.updateMany({ where: { id: { in: created.incidents } }, data: { deletedAt: new Date() } });
    await database().safeguardingCase.updateMany({ where: { id: { in: created.cases } }, data: { deletedAt: new Date() } });
    await testApp.close();
    await closeDatabase();
  });

  it('keeps people without the insight permission out entirely', async () => {
    expect((await staff.get('/insights')).status).toBe(403);
    expect((await staff.get('/insights/stats')).status).toBe(403);
    expect((await staff.post('/insights/generate')).status).toBe(403);
  });

  it('proposes a risk when incidents cluster, and shows it only to people who can see incidents at that home', async () => {
    await addIncidents(6, 'A');
    const run = await administrator.post('/insights/generate');
    expect(run.status).toBe(200);
    const list = (await administrator.get('/insights', { kind: 'RISK_SIGNAL', limit: 100 })).body.data as Array<{ id: string; title: string; careHomeName: string }>;
    const cluster = list.find((row) => row.title.toLowerCase().includes('falls') && row.careHomeName === 'Oakfield House');
    expect(cluster).toBeDefined();

    expect((await insightTitles(oakfield)).some((title) => title.toLowerCase().includes('falls'))).toBe(true);
    // Willow's manager holds incident:view only at Willow; the insight is about Oakfield.
    expect((await insightTitles(willow)).some((title) => title.includes('Oakfield'))).toBe(false);
    expect((await willow.get(`/insights/${cluster?.id}`)).status).toBe(404);
    // A person who may read insights but not incidents does not see it either.
    expect((await insightTitles(viewerWithoutIncidents)).some((title) => title.toLowerCase().includes('falls'))).toBe(false);
    expect((await viewerWithoutIncidents.get(`/insights/${cluster?.id}`)).status).toBe(404);

    const detail = (await oakfield.get(`/insights/${cluster?.id}`)).body;
    expect(detail.references.length).toBeGreaterThan(0);
    expect(detail.draftRisk).toMatchObject({ category: 'Clinical care' });
    expect(JSON.stringify(detail)).not.toMatch(/E2E incident/); // counts and references only, never the record text
  });

  it('creates nothing until a person accepts, then records the risk and marks the insight actioned', async () => {
    const before = await database().risk.count({ where: { organisationId } });
    const cluster = ((await administrator.get('/insights', { kind: 'RISK_SIGNAL', limit: 100 })).body.data as Array<{ id: string; title: string }>).find((row) => row.title.toLowerCase().includes('falls')) as { id: string };
    expect(await database().risk.count({ where: { organisationId } })).toBe(before);

    const accepted = await oakfield.post(`/insights/${cluster.id}/accept-risk`, {});
    expect(accepted.status).toBe(201);
    expect(accepted.body.reference).toMatch(/^RSK-/);
    expect(await database().risk.count({ where: { organisationId } })).toBe(before + 1);
    const detail = (await oakfield.get(`/insights/${cluster.id}`)).body;
    expect(detail.status).toBe('ACTIONED');
    expect((await oakfield.post(`/insights/${cluster.id}/accept-risk`, {})).status).toBe(409);
  });

  it('lets only people with insight:edit dismiss, keeps a dismissed insight dismissed, and resolves what clears', async () => {
    const stored = await database().insight.findFirstOrThrow({ where: { organisationId, sourceKey: { startsWith: 'signal:incident-cluster:' } } });
    // The accepted one is ACTIONED; once the condition clears on the next run it is resolved.
    await database().incident.updateMany({ where: { id: { in: created.incidents } }, data: { deletedAt: new Date() } });
    const second = await administrator.post('/insights/generate');
    expect(second.body.resolved).toBeGreaterThan(0);
    expect((await database().insight.findFirstOrThrow({ where: { id: stored.id } })).status).toBe('RESOLVED');

    // A new cluster re-opens it; a manager cannot dismiss it (no insight:edit), an administrator can.
    await database().incident.updateMany({ where: { id: { in: created.incidents } }, data: { deletedAt: null } });
    await administrator.post('/insights/generate');
    const reopened = await database().insight.findFirstOrThrow({ where: { id: stored.id } });
    expect(reopened.status).toBe('NEW');
    expect((await oakfield.post(`/insights/${stored.id}/dismiss`, { reason: 'Not now' })).status).toBe(403);
    const dismissed = await administrator.post(`/insights/${stored.id}/dismiss`, { reason: 'Known and being handled' });
    expect(dismissed.status).toBe(200);
    expect(dismissed.body.status).toBe('DISMISSED');
    await administrator.post('/insights/generate');
    expect((await database().insight.findFirstOrThrow({ where: { id: stored.id } })).status).toBe('DISMISSED');
  });

  it('shows a safeguarding trend as a count, only to people who may read safeguarding', async () => {
    for (let index = 0; index < 5; index++) {
      const row = await database().safeguardingCase.create({
        data: { organisationId, careHomeId: oak, reference: `SG-E2E-${stamp}-${index}`, concernCategory: 'Neglect and acts of omission', individualName: 'E2E Person', raisedAt: new Date(Date.now() - (index + 1) * DAY), description: 'E2E narrative that must never appear', reporterId: (await database().user.findFirstOrThrow({ where: { email: 'priya.nair@careplusparadise.test' } })).id },
      });
      created.cases.push(row.id);
    }
    await administrator.post('/insights/generate');
    const adminTitles = await insightTitles(administrator);
    expect(adminTitles.some((title) => title.toLowerCase().includes('safeguarding'))).toBe(true);
    expect((await insightTitles(oakfield)).some((title) => title.toLowerCase().includes('safeguarding'))).toBe(false);
    const row = await database().insight.findFirstOrThrow({ where: { organisationId, sourceKey: { startsWith: 'signal:safeguarding-count:' } } });
    expect(JSON.stringify(row)).not.toMatch(/E2E Person|E2E narrative/);
  });

  it('benchmarks homes, naming only the homes the viewer may see', async () => {
    const refreshed = await administrator.post('/insights/benchmarks/refresh');
    expect(refreshed.status).toBe(200);
    expect(refreshed.body.snapshots).toBeGreaterThan(1);
    expect((await oakfield.post('/insights/benchmarks/refresh')).status).toBe(403);

    const all = (await administrator.get('/insights/benchmarks')).body;
    expect(all.homes.length).toBeGreaterThan(1);
    expect(all.homes.map((home: { label: string }) => home.label)).toContain('Oakfield House');

    const mine = (await oakfield.get('/insights/benchmarks')).body;
    const labels = mine.homes.map((home: { label: string }) => home.label);
    expect(labels).toContain('Oakfield House');
    expect(labels.filter((label: string) => label !== 'Oakfield House').every((label: string) => /^Home [A-Z]+$/.test(label))).toBe(true);
    expect(JSON.stringify(mine)).not.toMatch(/Willow Court|Elm Grove/);
    expect(mine.homes.filter((home: { isOwnHome: boolean }) => !home.isOwnHome).every((home: { careHomeId: string }) => home.careHomeId.startsWith('peer-'))).toBe(true);
    expect((await oakfield.get('/insights/benchmarks', { careHomeId: await homeId('WIL') })).status).toBe(403);
    expect((await administrator.get('/insights/benchmarks', { metric: 'complianceScore' })).body.metric).toBe('complianceScore');
  });

  it('shows the portfolio only to people who oversee more than one home', async () => {
    const portfolio = await administrator.get('/insights/portfolio');
    expect(portfolio.status).toBe(200);
    expect(portfolio.body.homes.length).toBeGreaterThan(1);
    expect(portfolio.body.homes[0].rank).toBe(1);
    expect((await oakfield.get('/insights/portfolio')).status).toBe(403);
  });

  it('runs the daily sweep over HTTP only with the shared secret', async () => {
    const refused = await fetch(`${testApp.baseUrl}/cron/insights-sweep`, { method: 'POST' });
    expect(refused.status).toBe(403);
    const accepted = await fetch(`${testApp.baseUrl}/cron/insights-sweep`, { method: 'POST', headers: { 'x-cron-secret': 'e2e-cron-secret' } });
    expect(accepted.status).toBe(200);
  });
});
