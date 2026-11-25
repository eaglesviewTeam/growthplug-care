import { ApiClient } from './support/api-client';
import { closeDatabase, database, ensureSecondOrganisation, homeId, isoDate, personWithPermissions, signIn } from './support/fixtures';
import { createTestApp, type TestApp } from './support/test-app';

const RUN = Date.now().toString().slice(-6);

const lines = (total: number) => [{ description: `E2E goods ${RUN}`, quantity: 1, unit: 'each', unitPrice: total }];

/** Phase 7.7 and 7.10: procurement (suppliers, approval limits, receiving) and business administration. */
describe('procurement and business: approval limits, receipts, contracts, budgets', () => {
  let testApp: TestApp;
  let administrator: ApiClient;
  let oakfield: ApiClient;
  let regional: ApiClient;
  let homeApprover: ApiClient;
  let staff: ApiClient;
  let auditor: ApiClient;
  let willow: ApiClient;
  let oak: string;
  let supplierId: string;

  beforeAll(async () => {
    testApp = await createTestApp();
    administrator = await signIn(testApp.baseUrl, 'administrator');
    oakfield = await signIn(testApp.baseUrl, 'oakfieldManager');
    regional = await signIn(testApp.baseUrl, 'regionalManager');
    staff = await signIn(testApp.baseUrl, 'staff');
    auditor = await signIn(testApp.baseUrl, 'auditor');
    willow = await signIn(testApp.baseUrl, 'willowManager');
    homeApprover = await personWithPermissions(testApp.baseUrl, administrator, { key: 'home-approver', permissions: ['procurement:view', 'procurement:approve', 'procurement:reject', 'careHome:view'], homeCode: 'OAK' });
    oak = await homeId('OAK');
  });
  afterAll(async () => {
    await testApp.close();
    await closeDatabase();
  });

  describe('suppliers', () => {
    it('adds a supplier that cannot be ordered from until a different person approves it', async () => {
      const created = await oakfield.post('/procurement/suppliers', { name: `E2E Supplies ${RUN}`, category: 'Medical and care supplies', email: 'orders@e2e-supplies.test', paymentTerms: '30 days' });
      expect(created.status).toBe(201);
      supplierId = created.body.id;
      expect((await oakfield.post('/procurement/suppliers', { name: `E2E Supplies ${RUN}` })).status).toBe(409);
      expect((await staff.post('/procurement/suppliers', { name: 'Staff supplier' })).status).toBe(403);
      const detail = await oakfield.get(`/procurement/suppliers/${supplierId}`);
      expect(detail.body.status).not.toBe('APPROVED');
    });

    it('is approved by someone with the approve permission who did not add it', async () => {
      expect((await oakfield.post(`/procurement/suppliers/${supplierId}/approve`)).status).toBe(403);
      expect((await administrator.post(`/procurement/suppliers/${supplierId}/approve`)).status).toBe(200);
      expect((await administrator.post(`/procurement/suppliers/${supplierId}/approve`)).status).toBe(409);
    });
  });

  describe('purchase requests and approval limits', () => {
    const raise = async (total: number, submit = true) => {
      const created = await oakfield.post('/procurement/requests', { careHomeId: oak, title: `E2E request £${total} ${RUN}`, justification: 'Needed for the home.', budgetCategory: 'Care supplies', lines: lines(total), submit });
      expect(created.status).toBe(201);
      return created.body.id as string;
    };

    it('refuses an empty or zero-value request and needs a valid budget category', async () => {
      expect((await oakfield.post('/procurement/requests', { careHomeId: oak, title: 'Empty', lines: [] })).status).toBe(400);
      expect((await oakfield.post('/procurement/requests', { careHomeId: oak, title: 'Bad category', budgetCategory: 'Snacks', lines: lines(10) })).status).toBe(400);
      const zero = await oakfield.post('/procurement/requests', { careHomeId: oak, title: 'Zero value', lines: lines(0), submit: true });
      expect(zero.status).toBe(400);
    });

    it('lets a home-level approver approve up to £500 but not more', async () => {
      const small = await raise(300);
      expect((await homeApprover.post(`/procurement/requests/${small}/approve`, { comments: 'Fine.' })).status).toBe(200);
      const medium = await raise(2000);
      const refused = await homeApprover.post(`/procurement/requests/${medium}/approve`, {});
      expect(refused.status).toBe(403);
      expect(refused.body.message).toMatch(/limit/i);
      expect((await regional.post(`/procurement/requests/${medium}/approve`, { comments: 'Within regional limit.' })).status).toBe(200);
    });

    it('lets a regional approver approve up to £5,000, and only an organisation approver above that', async () => {
      const large = await raise(6000);
      expect((await homeApprover.post(`/procurement/requests/${large}/approve`, {})).status).toBe(403);
      const regionalTry = await regional.post(`/procurement/requests/${large}/approve`, {});
      expect(regionalTry.status).toBe(403);
      expect((await administrator.post(`/procurement/requests/${large}/approve`, { comments: 'Approved at organisation level.' })).status).toBe(200);
    });

    it('does not let a person approve or reject a request they raised', async () => {
      const own = await oakfield.post('/procurement/requests', { careHomeId: oak, title: `E2E own request ${RUN}`, lines: lines(100) });
      const id = own.body.id;
      await oakfield.post(`/procurement/requests/${id}/submit`);
      expect((await oakfield.post(`/procurement/requests/${id}/approve`, {})).status).toBe(403);
      expect((await oakfield.post(`/procurement/requests/${id}/reject`, { comments: 'Changed my mind.' })).status).toBe(403);
      expect((await administrator.post(`/procurement/requests/${id}/reject`, {})).status).toBe(400);
      expect((await administrator.post(`/procurement/requests/${id}/reject`, { comments: 'Please use the framework supplier.' })).status).toBe(200);
    });

    it('keeps a decided request fixed', async () => {
      const id = await raise(80, false);
      expect((await oakfield.post(`/procurement/requests/${id}/submit`)).status).toBeLessThan(300);
      expect((await oakfield.patch(`/procurement/requests/${id}`, { title: 'Changed after submitting' })).status).toBe(409);
    });
  });

  describe('orders and receiving goods', () => {
    let orderId: string;
    let lineId: string;

    it('raises an order from an approved request only for an approved supplier', async () => {
      const request = await oakfield.post('/procurement/requests', { careHomeId: oak, title: `E2E order request ${RUN}`, budgetCategory: 'Care supplies', lines: [{ description: 'Gloves, box of 100', quantity: 10, unit: 'box', unitPrice: 8 }], submit: true });
      await homeApprover.post(`/procurement/requests/${request.body.id}/approve`, {});
      const unapproved = await oakfield.post('/procurement/suppliers', { name: `E2E Unapproved ${RUN}` });
      const refused = await oakfield.post('/procurement/orders', { requestId: request.body.id, supplierId: unapproved.body.id });
      expect([403, 409]).toContain(refused.status);
      const order = await oakfield.post('/procurement/orders', { requestId: request.body.id, supplierId });
      expect(order.status).toBe(201);
      orderId = order.body.id;
      lineId = (await oakfield.get(`/procurement/orders/${orderId}`)).body.lines[0].id;
    });

    it('cannot receive goods before the order is sent, and cannot be sent with a past delivery date', async () => {
      expect((await oakfield.post(`/procurement/orders/${orderId}/receive`, { lines: [{ lineId, quantity: 1 }] })).status).toBe(409);
      expect((await oakfield.post(`/procurement/orders/${orderId}/send`, { expectedAt: '2020-01-01' })).status).toBe(400);
      expect((await oakfield.post(`/procurement/orders/${orderId}/send`, { expectedAt: isoDate(7) })).status).toBe(200);
    });

    it('blocks receiving more than was ordered, and accepts a partial delivery', async () => {
      const over = await oakfield.post(`/procurement/orders/${orderId}/receive`, { lines: [{ lineId, quantity: 11 }] });
      expect(over.status).toBe(400);
      expect(JSON.stringify(over.body)).toMatch(/still to arrive/i);
      const partial = await oakfield.post(`/procurement/orders/${orderId}/receive`, { lines: [{ lineId, quantity: 6 }], notes: 'First pallet.' });
      expect(partial.status).toBe(200);
      expect((await oakfield.get(`/procurement/orders/${orderId}`)).body.status).toBe('PARTIALLY_RECEIVED');
      const again = await oakfield.post(`/procurement/orders/${orderId}/receive`, { lines: [{ lineId, quantity: 5 }] });
      expect(again.status).toBe(400);
    });

    it('completes on the final delivery and can no longer be cancelled', async () => {
      expect((await oakfield.post(`/procurement/orders/${orderId}/receive`, { lines: [{ lineId, quantity: 4 }] })).status).toBe(200);
      expect((await oakfield.get(`/procurement/orders/${orderId}`)).body.status).toBe('RECEIVED');
      expect((await oakfield.post(`/procurement/orders/${orderId}/cancel`, { reason: 'Too late.' })).status).toBe(409);
    });

    it('stops a direct order going over the buyer\'s approval limit', async () => {
      const direct = await oakfield.post('/procurement/orders', { direct: { careHomeId: oak, title: `E2E direct ${RUN}`, budgetCategory: 'Equipment' }, supplierId, lines: [{ description: 'Profiling bed', quantity: 1, unitPrice: 6500 }] });
      expect([403, 409]).toContain(direct.status);
    });

    it('shows spend against budget to the people who may see procurement', async () => {
      const spend = await oakfield.get('/procurement/spend', { careHomeId: oak });
      expect(spend.status).toBe(200);
      expect((await staff.get('/procurement/spend')).status).toBe(403);
    });
  });

  describe('business: contracts, budgets and licences', () => {
    let contractId: string;
    let budgetId: string;

    it('keeps contracts with a renewal date and notice period, and terminates only with a reason', async () => {
      const created = await administrator.post('/business/contracts', { title: `E2E waste collection ${RUN}`, counterparty: 'Clean Co', startDate: isoDate(-300), endDate: isoDate(60), renewalDate: isoDate(60), noticeDays: 30, value: 12000, autoRenews: false });
      expect(created.status).toBe(201);
      contractId = created.body.id;
      expect((await administrator.post('/business/contracts', { title: 'No start' })).status).toBe(400);
      expect((await administrator.post(`/business/contracts/${contractId}/terminate`, {})).status).toBe(400);
      expect((await administrator.post(`/business/contracts/${contractId}/terminate`, { reason: 'Supplier changed.' })).status).toBe(200);
      expect((await administrator.get(`/business/contracts/${contractId}`)).body.status).toMatch(/TERMINATED/);
    });

    it('keeps budgets by home, month and category, and refuses a duplicate line', async () => {
      const created = await administrator.post('/business/budgets', { careHomeId: oak, financialYear: 2026, month: 3, category: 'Care supplies', budgetAmount: 5000, actualAmount: 1200 });
      expect([201, 409]).toContain(created.status);
      if (created.status === 201) {
        budgetId = created.body.id;
        expect((await administrator.post('/business/budgets', { careHomeId: oak, financialYear: 2026, month: 3, category: 'Care supplies', budgetAmount: 100 })).status).toBe(409);
        expect((await administrator.patch(`/business/budgets/${budgetId}`, { actualAmount: 1500 })).status).toBe(200);
      }
      expect((await administrator.post('/business/budgets', { careHomeId: oak, financialYear: 1999, category: 'Care supplies', budgetAmount: 1 })).status).toBe(400);
      expect((await administrator.post('/business/budgets', { careHomeId: oak, financialYear: 2026, category: 'Snacks', budgetAmount: 1 })).status).toBe(400);
    });

    it('tracks licences and shows the overview and IT assets', async () => {
      expect((await administrator.post('/business/licences', { name: `E2E care software ${RUN}`, vendor: 'Vendor', seats: 50, seatsUsed: 61, annualCost: 4000, renewalDate: isoDate(40) })).status).toBe(201);
      expect((await administrator.get('/business/overview')).status).toBe(200);
      expect((await administrator.get('/business/it-assets')).status).toBe(200);
      expect((await administrator.get('/business/stats')).status).toBe(200);
    });

    it('is closed to people without business access and read-only for those who only view', async () => {
      expect((await staff.get('/business/contracts')).status).toBe(403);
      expect((await auditor.get('/business/budgets')).status).toBe(403);
      expect((await oakfield.get('/business/contracts')).status).toBe(200);
      expect((await oakfield.post('/business/contracts', { title: 'Manager contract', startDate: isoDate(0) })).status).toBe(403);
      expect((await oakfield.patch(`/business/contracts/${contractId}`, { title: 'Hijacked' })).status).toBe(403);
    });
  });

  describe('a second organisation', () => {
    it('cannot read or change suppliers, requests, orders, contracts or budgets', async () => {
      const { administrator: birch } = await ensureSecondOrganisation(testApp.baseUrl);
      const db = database();
      const request = await db.purchaseRequest.findFirstOrThrow({ where: { careHomeId: oak } });
      const order = await db.purchaseOrder.findFirstOrThrow({ where: { careHomeId: oak } });
      const contract = await db.businessContract.findFirstOrThrow({ where: {} });
      const attempts = await Promise.all([
        birch.get(`/procurement/suppliers/${supplierId}`),
        birch.patch(`/procurement/suppliers/${supplierId}`, { name: 'Hijack' }),
        birch.post(`/procurement/suppliers/${supplierId}/suspend`, { reason: 'Hijack' }),
        birch.post(`/procurement/requests/${request.id}/approve`, {}),
        birch.patch(`/procurement/requests/${request.id}`, { title: 'Hijack' }),
        birch.get(`/procurement/orders/${order.id}`),
        birch.post(`/procurement/orders/${order.id}/cancel`, { reason: 'Hijack' }),
        birch.post(`/procurement/orders/${order.id}/receive`, { lines: [{ lineId: '00000000-0000-4000-8000-000000000000', quantity: 1 }] }),
        birch.get(`/business/contracts/${contract.id}`),
        birch.patch(`/business/contracts/${contract.id}`, { title: 'Hijack' }),
        birch.post(`/business/contracts/${contract.id}/terminate`, { reason: 'Hijack' }),
        birch.post('/procurement/requests', { careHomeId: oak, title: 'Cross-organisation', lines: lines(10) }),
        birch.post('/business/budgets', { careHomeId: oak, financialYear: 2026, category: 'Care supplies', budgetAmount: 5 }),
      ]);
      for (const attempt of attempts) expect([400, 403, 404]).toContain(attempt.status);
      for (const path of ['/procurement/suppliers', '/procurement/orders', '/business/contracts', '/business/budgets', '/business/licences']) {
        const list = await birch.get(path, { limit: 100 });
        expect(JSON.stringify(list.body)).not.toMatch(new RegExp(`${supplierId}|${order.id}|${contract.id}`));
      }
      expect(await db.supplier.count({ where: { name: { startsWith: 'Hijack' } } })).toBe(0);
      expect([403, 404]).toContain((await willow.get(`/procurement/orders/${order.id}`)).status);
    });
  });
});
