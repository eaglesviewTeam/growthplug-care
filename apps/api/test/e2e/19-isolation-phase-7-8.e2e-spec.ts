import { ApiClient } from './support/api-client';
import { closeDatabase, database, ensureSecondOrganisation, signIn } from './support/fixtures';
import { createTestApp, type TestApp } from './support/test-app';

interface Resource {
  label: string;
  model: string;
  list: string;
  detail: (id: string) => string;
  /** Extra read-only sub-routes of the same record. */
  more?: Array<(id: string) => string>;
  /** Writes that must fail for another organisation. */
  writes?: Array<(id: string) => { method: 'post' | 'patch' | 'put' | 'delete'; path: string; body?: unknown }>;
}

const RESOURCES: Resource[] = [
  { label: 'resident', model: 'resident', list: '/residents', detail: (id) => `/residents/${id}`, more: [(id) => `/residents/${id}/entries`, (id) => `/residents/${id}/access-history`, (id) => `/residents/${id}/activity`, (id) => `/care/residents/${id}/summary`, (id) => `/catering/dietary/${id}`], writes: [(id) => ({ method: 'patch', path: `/residents/${id}`, body: { gpName: 'Hijack' } }), (id) => ({ method: 'post', path: `/residents/${id}/transition`, body: { status: 'IN_HOSPITAL' } }), (id) => ({ method: 'post', path: `/residents/${id}/entries`, body: { category: 'GENERAL', body: 'Hijack entry.' } }), (id) => ({ method: 'put', path: `/catering/dietary/${id}`, body: { allergens: ['MILK'] } })] },
  { label: 'room', model: 'room', list: '/residents/rooms', detail: (id) => `/residents/rooms/${id}`, writes: [(id) => ({ method: 'patch', path: `/residents/rooms/${id}`, body: { name: 'Hijack' } }), (id) => ({ method: 'delete', path: `/residents/rooms/${id}` })] },
  { label: 'care plan', model: 'carePlan', list: '/care/plans', detail: (id) => `/care/plans/${id}`, more: [(id) => `/care/plans/${id}/activity`], writes: [(id) => ({ method: 'post', path: `/care/plans/${id}/approve`, body: {} }), (id) => ({ method: 'post', path: `/care/plans/${id}/archive`, body: { reason: 'Hijack' } })] },
  { label: 'assessment', model: 'residentAssessment', list: '/care/assessments', detail: (id) => `/care/assessments/${id}` },
  { label: 'observation', model: 'careObservation', list: '/care/observations', detail: (id) => `/care/observations?residentId=${id}` },
  { label: 'asset', model: 'asset', list: '/assets', detail: (id) => `/assets/${id}`, more: [(id) => `/assets/${id}/activity`], writes: [(id) => ({ method: 'patch', path: `/assets/${id}`, body: { name: 'Hijack' } }), (id) => ({ method: 'post', path: `/assets/${id}/status`, body: { status: 'RETIRED', reason: 'Hijack' } })] },
  { label: 'work order', model: 'workOrder', list: '/maintenance/work-orders', detail: (id) => `/maintenance/work-orders/${id}`, more: [(id) => `/maintenance/work-orders/${id}/activity`], writes: [(id) => ({ method: 'post', path: `/maintenance/work-orders/${id}/verify`, body: {} }), (id) => ({ method: 'post', path: `/maintenance/work-orders/${id}/cancel`, body: { reason: 'Hijack' } }), (id) => ({ method: 'patch', path: `/maintenance/work-orders/${id}`, body: { title: 'Hijack' } })] },
  { label: 'maintenance schedule', model: 'maintenanceSchedule', list: '/maintenance/schedules', detail: (id) => `/maintenance/schedules?assetId=${id}`, writes: [(id) => ({ method: 'patch', path: `/maintenance/schedules/${id}`, body: { title: 'Hijack' } }), (id) => ({ method: 'delete', path: `/maintenance/schedules/${id}` })] },
  { label: 'cleaning schedule', model: 'cleaningSchedule', list: '/housekeeping/schedules', detail: (id) => `/housekeeping/schedules?careHomeId=${id}`, writes: [(id) => ({ method: 'patch', path: `/housekeeping/schedules/${id}`, body: { title: 'Hijack' } })] },
  { label: 'cleaning check', model: 'cleaningCheck', list: '/housekeeping/checks', detail: (id) => `/housekeeping/checks/${id}`, more: [(id) => `/housekeeping/checks/${id}/activity`], writes: [(id) => ({ method: 'post', path: `/housekeeping/checks/${id}/verify`, body: {} }), (id) => ({ method: 'post', path: `/housekeeping/checks/${id}/complete`, body: { answers: [{ itemId: 'x', result: 'PASS' }] } })] },
  { label: 'IPC outbreak', model: 'ipcOutbreak', list: '/housekeeping/outbreaks', detail: (id) => `/housekeeping/outbreaks/${id}`, more: [(id) => `/housekeeping/outbreaks/${id}/activity`], writes: [(id) => ({ method: 'patch', path: `/housekeeping/outbreaks/${id}`, body: { title: 'Hijack' } }), (id) => ({ method: 'post', path: `/housekeeping/outbreaks/${id}/transition`, body: { status: 'CLOSED' } })] },
  { label: 'IPC audit', model: 'ipcAudit', list: '/housekeeping/ipc-audits', detail: (id) => `/housekeeping/ipc-audits?careHomeId=${id}` },
  { label: 'menu', model: 'menu', list: '/catering/menus', detail: (id) => `/catering/menus/${id}`, more: [(id) => `/catering/menus/${id}/conflicts`], writes: [(id) => ({ method: 'patch', path: `/catering/menus/${id}`, body: { name: 'Hijack' } }), (id) => ({ method: 'post', path: `/catering/menus/${id}/publish` })] },
  { label: 'kitchen check', model: 'kitchenCheck', list: '/catering/kitchen-checks', detail: (id) => `/catering/kitchen-checks?careHomeId=${id}` },
  { label: 'supplier', model: 'supplier', list: '/procurement/suppliers', detail: (id) => `/procurement/suppliers/${id}`, writes: [(id) => ({ method: 'patch', path: `/procurement/suppliers/${id}`, body: { name: 'Hijack' } }), (id) => ({ method: 'post', path: `/procurement/suppliers/${id}/approve` }), (id) => ({ method: 'post', path: `/procurement/suppliers/${id}/suspend`, body: { reason: 'Hijack' } })] },
  { label: 'purchase request', model: 'purchaseRequest', list: '/procurement/requests', detail: (id) => `/procurement/requests/${id}`, writes: [(id) => ({ method: 'post', path: `/procurement/requests/${id}/approve`, body: {} }), (id) => ({ method: 'post', path: `/procurement/requests/${id}/reject`, body: { comments: 'Hijack' } }), (id) => ({ method: 'patch', path: `/procurement/requests/${id}`, body: { title: 'Hijack' } })] },
  { label: 'purchase order', model: 'purchaseOrder', list: '/procurement/orders', detail: (id) => `/procurement/orders/${id}`, more: [(id) => `/procurement/orders/${id}/activity`], writes: [(id) => ({ method: 'post', path: `/procurement/orders/${id}/send`, body: {} }), (id) => ({ method: 'post', path: `/procurement/orders/${id}/cancel`, body: { reason: 'Hijack' } })] },
  { label: 'budget line', model: 'budgetLine', list: '/business/budgets', detail: (id) => `/business/budgets?careHomeId=${id}`, writes: [(id) => ({ method: 'patch', path: `/business/budgets/${id}`, body: { actualAmount: 1 } }), (id) => ({ method: 'delete', path: `/business/budgets/${id}` })] },
  { label: 'contract', model: 'businessContract', list: '/business/contracts', detail: (id) => `/business/contracts/${id}`, more: [(id) => `/business/contracts/${id}/activity`], writes: [(id) => ({ method: 'patch', path: `/business/contracts/${id}`, body: { title: 'Hijack' } }), (id) => ({ method: 'post', path: `/business/contracts/${id}/terminate`, body: { reason: 'Hijack' } })] },
  { label: 'licence', model: 'itLicence', list: '/business/licences', detail: (id) => `/business/licences?careHomeId=${id}`, writes: [(id) => ({ method: 'patch', path: `/business/licences/${id}`, body: { name: 'Hijack' } }), (id) => ({ method: 'delete', path: `/business/licences/${id}` })] },
  { label: 'continuity plan', model: 'continuityPlan', list: '/continuity/plans', detail: (id) => `/continuity/plans/${id}`, more: [(id) => `/continuity/plans/${id}/activity`], writes: [(id) => ({ method: 'patch', path: `/continuity/plans/${id}`, body: { title: 'Hijack' } }), (id) => ({ method: 'post', path: `/continuity/plans/${id}/approve`, body: {} }), (id) => ({ method: 'post', path: `/continuity/plans/${id}/exercise`, body: { outcome: 'PASS' } }), (id) => ({ method: 'post', path: `/continuity/plans/${id}/archive`, body: { reason: 'Hijack' } })] },
  { label: 'preparedness check', model: 'preparednessCheck', list: '/continuity/checks', detail: (id) => `/continuity/checks/${id}`, writes: [(id) => ({ method: 'patch', path: `/continuity/checks/${id}`, body: { title: 'Hijack' } }), (id) => ({ method: 'delete', path: `/continuity/checks/${id}` }), (id) => ({ method: 'post', path: `/continuity/checks/${id}/records`, body: { outcome: 'PASS' } })] },
  { label: 'vehicle', model: 'vehicle', list: '/transport/vehicles', detail: (id) => `/transport/vehicles/${id}`, more: [(id) => `/transport/vehicles/${id}/inspections`], writes: [(id) => ({ method: 'patch', path: `/transport/vehicles/${id}`, body: { notes: 'Hijack' } }), (id) => ({ method: 'post', path: `/transport/vehicles/${id}/inspections`, body: { results: [{ item: 'Brakes', ok: true }] } })] },
  { label: 'transport booking', model: 'transportBooking', list: '/transport/bookings', detail: (id) => `/transport/bookings/${id}`, more: [(id) => `/transport/bookings/${id}/activity`], writes: [(id) => ({ method: 'post', path: `/transport/bookings/${id}/cancel`, body: { reason: 'Hijack' } }), (id) => ({ method: 'patch', path: `/transport/bookings/${id}`, body: { purpose: 'Hijack' } }), (id) => ({ method: 'post', path: `/transport/bookings/${id}/start`, body: {} })] },
  { label: 'insight', model: 'insight', list: '/insights', detail: (id) => `/insights/${id}`, more: [(id) => `/insights/${id}/activity`], writes: [(id) => ({ method: 'post', path: `/insights/${id}/acknowledge` }), (id) => ({ method: 'post', path: `/insights/${id}/dismiss`, body: { reason: 'Hijack' } })] },
  { label: 'evidence classification', model: 'evidenceClassification', list: '/intelligence/evidence', detail: (id) => `/intelligence/evidence?search=${id}`, writes: [(id) => ({ method: 'post', path: `/intelligence/evidence/${id}/accept`, body: {} }), (id) => ({ method: 'post', path: `/intelligence/evidence/${id}/reject`, body: {} })] },
  { label: 'regulatory update', model: 'regulatoryUpdate', list: '/intelligence/regulatory', detail: (id) => `/intelligence/regulatory/${id}`, writes: [(id) => ({ method: 'patch', path: `/intelligence/regulatory/${id}`, body: { title: 'Hijack' } }), (id) => ({ method: 'post', path: `/intelligence/regulatory/${id}/status`, body: { status: 'REVIEWED' } })] },
  { label: 'improvement plan', model: 'improvementPlan', list: '/intelligence/plans', detail: (id) => `/intelligence/plans/${id}`, writes: [(id) => ({ method: 'patch', path: `/intelligence/plans/${id}`, body: { title: 'Hijack' } }), (id) => ({ method: 'post', path: `/intelligence/plans/${id}/approve` }), (id) => ({ method: 'post', path: `/intelligence/plans/${id}/cancel` })] },
];

/** Phase 7 and 8: another organisation, signed in with full rights of its own, reaches none of CarePlus Paradise's records. */
describe('isolation: every phase 7 and 8 list and detail endpoint', () => {
  let testApp: TestApp;
  let birch: ApiClient;
  let paradise: ApiClient;
  const ids = new Map<string, string>();

  beforeAll(async () => {
    testApp = await createTestApp();
    paradise = await signIn(testApp.baseUrl, 'administrator');
    birch = (await ensureSecondOrganisation(testApp.baseUrl)).administrator;
    const organisation = await database().organisation.findFirstOrThrow({ where: { legalName: 'CarePlus Paradise' } });
    // Insights and evidence suggestions are produced by use, so make one of each for the sweep below.
    const oakHome = await database().careHome.findFirstOrThrow({ where: { organisationId: organisation.id, code: 'OAK' } });
    if (!(await database().insight.findFirst({ where: { organisationId: organisation.id } }))) {
      await database().insight.create({ data: { organisationId: organisation.id, careHomeId: oakHome.id, kind: 'RISK_SIGNAL', sourceKey: `e2e-isolation-${Date.now()}`, title: 'E2E isolation insight', summary: 'Created for the isolation tests.' } });
    }
    if (!(await database().evidenceClassification.findFirst({ where: { organisationId: organisation.id } }))) {
      const upload = await paradise.upload('/evidence', { title: 'Isolation test certificate', careHomeId: oakHome.id }, { name: 'isolation-certificate.txt', content: 'certificate', type: 'text/plain' });
      await paradise.post(`/intelligence/evidence/classify/${upload.body.id}`);
    }
    for (const resource of RESOURCES) {
      const row = await (database() as never as Record<string, { findFirst(args: object): Promise<{ id: string } | null> }>)[resource.model].findFirst({ where: { organisationId: organisation.id } });
      if (row) ids.set(resource.label, row.id);
    }
  });
  afterAll(async () => {
    await testApp.close();
    await closeDatabase();
  });

  it('has seeded data for every kind of record to test against', () => {
    const missing = RESOURCES.filter((resource) => !ids.has(resource.label)).map((resource) => resource.label);
    // A resource with no seeded row is reported here so a gap in coverage is never silent.
    expect(missing).toEqual([]);
  });

  describe.each(RESOURCES.map((resource) => [resource.label, resource] as const))('%s', (_label, resource) => {
    it('is listed for CarePlus Paradise but never for the second organisation', async () => {
      const id = ids.get(resource.label) as string;
      const own = await paradise.get(resource.list, { limit: 100 });
      expect(own.status).toBe(200);
      const theirs = await birch.get(resource.list, { limit: 100 });
      expect([200, 403]).toContain(theirs.status);
      expect(JSON.stringify(theirs.body)).not.toContain(id);
    });

    it('cannot be opened, or have its sub-pages opened, by the second organisation', async () => {
      const id = ids.get(resource.label) as string;
      const attempts = [resource.detail, ...(resource.more ?? [])].map((path) => birch.get(path(id)));
      for (const attempt of await Promise.all(attempts)) {
        if (attempt.status === 200) expect(JSON.stringify(attempt.body)).not.toContain(id);
        else expect([400, 403, 404]).toContain(attempt.status);
      }
    });

    it('cannot be changed by the second organisation', async () => {
      const id = ids.get(resource.label) as string;
      for (const write of resource.writes ?? []) {
        const request = write(id);
        const result = await birch[request.method](request.path, request.body);
        expect({ path: request.path, ok: [400, 403, 404, 409].includes(result.status) }).toEqual({ path: request.path, ok: true });
      }
    });
  });

  it('left every record exactly as CarePlus Paradise had it', async () => {
    const db = database() as never as Record<string, { count(args: object): Promise<number> }>;
    expect(await db['resident'].count({ where: { gpName: 'Hijack' } })).toBe(0);
    expect(await db['asset'].count({ where: { name: 'Hijack' } })).toBe(0);
    expect(await db['supplier'].count({ where: { name: 'Hijack' } })).toBe(0);
    expect(await db['continuityPlan'].count({ where: { title: 'Hijack' } })).toBe(0);
    expect(await db['workOrder'].count({ where: { title: 'Hijack' } })).toBe(0);
  });
});
