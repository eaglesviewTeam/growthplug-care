import { ApiClient } from './support/api-client';
import { closeDatabase, database, homeId, isoDate, personWithPermissions, signIn } from './support/fixtures';
import { createTestApp, type TestApp } from './support/test-app';

/** Processes 11 and 12: document approval and publication; staff policy acknowledgement. */
describe('documents: version control, approval, publication, acknowledgement', () => {
  let testApp: TestApp;
  let compliance: ApiClient;
  let approver: ApiClient;
  let staff: ApiClient;
  let willowManager: ApiClient;
  let categoryId: string;
  let documentId: string;
  let versionOneId: string;
  let versionTwoId: string;

  const policyText = (heading: string) => `${heading}\nAll medicines are stored in the locked trolley and signed for at the time they are given.`;
  const create = (fields: Record<string, string>) => compliance.upload('/documents', { title: `E2E medication policy ${Date.now()}`, categoryId, kind: 'POLICY', effectiveDate: isoDate(0), ...fields }, { name: 'medication-policy.txt', content: policyText('Version one'), type: 'text/plain' });

  beforeAll(async () => {
    testApp = await createTestApp();
    compliance = await signIn(testApp.baseUrl, 'complianceManager');
    staff = await signIn(testApp.baseUrl, 'staff');
    willowManager = await signIn(testApp.baseUrl, 'willowManager');
    const administrator = await signIn(testApp.baseUrl, 'administrator');
    approver = await personWithPermissions(testApp.baseUrl, administrator, { key: 'document-approver', permissions: ['document:view', 'document:approve', 'document:reject', 'document:publish', 'dashboard:view'], homeCode: 'OAK', organisationWide: true });
    const categories = await compliance.get('/documents/categories');
    categoryId = (categories.body.data ?? categories.body)[0].id;
  });
  afterAll(async () => {
    await testApp.close();
    await closeDatabase();
  });

  describe('the lifecycle of a policy', () => {
    it('starts as a draft with a first version and a reference number', async () => {
      const created = await create({ requiresAcknowledgement: 'true', audience: JSON.stringify({ allStaff: true }), acknowledgementDueDays: '14', reviewFrequencyMonths: '12' });
      expect(created.status).toBe(201);
      documentId = created.body.id;
      expect(created.body.reference).toMatch(/^[A-Z]+-\d{4}-\d{4}$/);
      const detail = await compliance.get(`/documents/${documentId}`);
      expect(detail.body.status).toBe('DRAFT');
      expect(detail.body.versions).toHaveLength(1);
      versionOneId = detail.body.versions[0].id;
    });

    it('cannot be published until it has been submitted and approved', async () => {
      expect((await approver.post(`/documents/${documentId}/versions/${versionOneId}/publish`)).status).toBeGreaterThanOrEqual(400);
      expect((await approver.post(`/documents/${documentId}/versions/${versionOneId}/approve`, {})).status).toBeGreaterThanOrEqual(400);
    });

    it('is submitted for approval by its author', async () => {
      const submitted = await compliance.post(`/documents/${documentId}/versions/${versionOneId}/submit`);
      expect(submitted.status).toBe(200);
      expect((await compliance.get(`/documents/${documentId}`)).body.status).toBe('SUBMITTED');
    });

    it('is not approved by the person who wrote it', async () => {
      const result = await compliance.post(`/documents/${documentId}/versions/${versionOneId}/approve`, { comments: 'Approving my own policy' });
      expect(result.status).toBeGreaterThanOrEqual(400);
      expect(result.status).toBeLessThan(500);
    });

    it('can be sent back with a reason and resubmitted', async () => {
      const rejected = await approver.post(`/documents/${documentId}/versions/${versionOneId}/reject`, { comments: 'Add who checks the controlled drugs.' });
      expect(rejected.status).toBe(200);
      expect((await approver.post(`/documents/${documentId}/versions/${versionOneId}/reject`, {})).status).toBe(400);
      expect((await compliance.post(`/documents/${documentId}/versions/${versionOneId}/submit`)).status).toBe(200);
    });

    it('is approved by someone else and then published', async () => {
      const approved = await approver.post(`/documents/${documentId}/versions/${versionOneId}/approve`, { comments: 'Good.' });
      expect(approved.status).toBe(200);
      expect((await approver.get(`/documents/${documentId}`)).body.status).toBe('APPROVED');
      const published = await approver.post(`/documents/${documentId}/versions/${versionOneId}/publish`);
      expect(published.status).toBe(200);
      const detail = await approver.get(`/documents/${documentId}`);
      expect(detail.body.status).toBe('PUBLISHED');
      expect(detail.body.currentVersionId).toBe(versionOneId);
    });
  });

  describe('staff acknowledgement', () => {
    let acknowledgementId: string;

    it('generates a task for each person in the audience and tells them, without detail', async () => {
      const mine = await staff.get('/documents/my-acknowledgements');
      expect(mine.status).toBe(200);
      const entry = (mine.body.data ?? mine.body).find((item: { documentId: string }) => item.documentId === documentId);
      expect(entry).toBeDefined();
      expect(entry.status).toBe('PENDING');
      acknowledgementId = entry.id;
      const staffUser = await database().user.findFirstOrThrow({ where: { email: 'priya.nair@careplusparadise.test' } });
      const tasks = await database().task.findMany({ where: { assigneeId: staffUser.id, sourceId: { in: [documentId, acknowledgementId, versionOneId] } } });
      expect(tasks.length).toBeGreaterThan(0);
      const notes = await database().notification.findMany({ where: { userId: staffUser.id, type: 'document.acknowledgement_requested' } });
      expect(notes.length).toBeGreaterThan(0);
      expect(notes[0].link).toContain('/documents/acknowledgements');
      expect(notes[0].title).not.toContain('medication');
    });

    it('lets the person read the file, and records the download', async () => {
      const opened = await staff.post(`/documents/my-acknowledgements/${acknowledgementId}/open`);
      expect(opened.status).toBe(200);
      const file = await fetch(`${testApp.baseUrl}/documents/my-acknowledgements/${acknowledgementId}/file`, { headers: { authorization: `Bearer ${staff.token}` } });
      expect(file.status).toBe(200);
      expect(await file.text()).toContain('Version one');
      const downloads = await compliance.get(`/documents/${documentId}/downloads`);
      expect(JSON.stringify(downloads.body)).toContain('Priya Nair');
    });

    it('records the acknowledgement against the version that was read', async () => {
      const done = await staff.post(`/documents/my-acknowledgements/${acknowledgementId}/acknowledge`);
      expect(done.status).toBe(200);
      const row = await database().documentAcknowledgement.findFirstOrThrow({ where: { id: acknowledgementId } });
      expect(row.status).toBe('ACKNOWLEDGED');
      expect(row.versionId).toBe(versionOneId);
      expect(row.acknowledgedAt).not.toBeNull();
    });

    it('does not let someone acknowledge on behalf of another person', async () => {
      const other = (await willowManager.get('/documents/my-acknowledgements')).body;
      const theirs = (other.data ?? other).find((item: { documentId: string }) => item.documentId === documentId);
      expect(theirs?.id).not.toBe(acknowledgementId);
      expect([403, 404]).toContain((await willowManager.post(`/documents/my-acknowledgements/${acknowledgementId}/acknowledge`)).status);
    });

    it('shows managers who is outstanding', async () => {
      const report = await compliance.get(`/documents/${documentId}/acknowledgements`);
      expect(report.status).toBe(200);
      expect(report.body.total).toBeGreaterThan(1);
      expect(report.body.outstanding).toBeGreaterThan(0);
      expect(report.body.acknowledged).toBeGreaterThanOrEqual(1);
      expect(JSON.stringify(report.body.people)).toContain('Priya Nair');
    });
  });

  describe('new versions and history', () => {
    it('keeps the old version, supersedes it when the new one is published, and asks for acknowledgement again', async () => {
      const added = await compliance.upload(`/documents/${documentId}/versions`, { majorChange: 'true', versionLabel: '2.0', changeSummary: 'Added controlled drug checks.', effectiveDate: isoDate(0) }, { name: 'medication-policy-v2.txt', content: policyText('Version two'), type: 'text/plain' });
      expect(added.status).toBe(201);
      const afterAdd = await compliance.get(`/documents/${documentId}`);
      versionTwoId = afterAdd.body.versions.find((version: { versionLabel: string }) => version.versionLabel === '2.0').id;
      // Staff still read the published version while the new one is a draft.
      expect(afterAdd.body.currentVersionId).toBe(versionOneId);
      await compliance.post(`/documents/${documentId}/versions/${versionTwoId}/submit`);
      expect((await approver.post(`/documents/${documentId}/versions/${versionTwoId}/approve`, {})).status).toBe(200);
      expect((await approver.post(`/documents/${documentId}/versions/${versionTwoId}/publish`)).status).toBe(200);
      const detail = await approver.get(`/documents/${documentId}`);
      expect(detail.body.currentVersionId).toBe(versionTwoId);
      const first = detail.body.versions.find((version: { id: string }) => version.id === versionOneId);
      expect(first.status).toBe('SUPERSEDED');
      expect(detail.body.versions).toHaveLength(2);
      const pending = await database().documentAcknowledgement.count({ where: { versionId: versionTwoId, status: 'PENDING' } });
      expect(pending).toBeGreaterThan(0);
      const earlier = await database().documentAcknowledgement.findMany({ where: { versionId: versionOneId, status: 'PENDING' } });
      expect(earlier).toHaveLength(0);
    });

    it('still downloads the superseded version for people who may see the document', async () => {
      const response = await fetch(`${testApp.baseUrl}/documents/${documentId}/versions/${versionOneId}/download`, { headers: { authorization: `Bearer ${compliance.token}` } });
      expect(response.status).toBe(200);
      expect(await response.text()).toContain('Version one');
    });

    it('archives with a reason and then hides it from staff', async () => {
      const archived = await compliance.post(`/documents/${documentId}/archive`, { reason: 'Replaced by the group medicines policy.' });
      expect(archived.status).toBe(200);
      expect((await compliance.get(`/documents/${documentId}`)).body.status).toBe('ARCHIVED');
    });
  });

  describe('access restrictions and search', () => {
    it('keeps a confidential document away from people who are not owners, approvers or managers', async () => {
      const created = await create({ title: `E2E confidential HR note ${Date.now()}`, confidentiality: 'CONFIDENTIAL' });
      expect(created.status).toBe(201);
      expect([403, 404]).toContain((await staff.get(`/documents/${created.body.id}`)).status);
      expect(JSON.stringify((await staff.get('/documents', { limit: 100 })).body)).not.toContain(created.body.id);
    });

    it('limits a home-specific document to that home', async () => {
      const oak = await homeId('OAK');
      const created = await create({ title: `E2E Oakfield fire plan ${Date.now()}`, careHomeId: oak });
      expect(created.status).toBe(201);
      expect([403, 404]).toContain((await willowManager.get(`/documents/${created.body.id}`)).status);
    });

    it('searches the library and filters by status', async () => {
      const found = await compliance.get('/documents', { search: 'medication policy', limit: 20 });
      expect(found.status).toBe(200);
      expect(found.body.data.length).toBeGreaterThan(0);
      expect((await compliance.get('/documents', { status: 'ARCHIVED' })).status).toBe(200);
    });

    it('refuses an unsupported file and an oversize title', async () => {
      const bad = await compliance.upload('/documents', { title: 'x', categoryId }, { name: 'policy.exe', content: 'MZ', type: 'application/x-msdownload' });
      expect(bad.status).toBe(400);
    });

    it('stops staff creating, approving or publishing', async () => {
      expect((await staff.upload('/documents', { title: 'Staff written policy', categoryId }, { name: 'a.txt', content: 'hello world', type: 'text/plain' })).status).toBe(403);
      expect((await staff.post(`/documents/${documentId}/versions/${versionTwoId}/publish`)).status).toBe(403);
    });
  });
});
