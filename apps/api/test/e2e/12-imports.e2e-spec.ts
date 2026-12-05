import { ApiClient } from './support/api-client';
import { closeDatabase, database, ensureSecondOrganisation, personWithPermissions, signIn } from './support/fixtures';
import { createTestApp, type TestApp } from './support/test-app';

/** Phase 6.1: the data migration process, from upload to sign-off. */
describe('data import: upload, check, approve, import, reconcile, sign off', () => {
  let testApp: TestApp;
  let uploader: ApiClient;
  let approver: ApiClient;
  let staff: ApiClient;
  let regionBatchId: string;

  const regionsCsv = ['Region name,Region code,Description', 'Yorkshire,YRK,Yorkshire and Humber', 'Wales,WLS,', 'South East again,SE,This code already exists', 'Bad code,B A D!,'].join('\r\n');

  beforeAll(async () => {
    testApp = await createTestApp();
    uploader = await signIn(testApp.baseUrl, 'administrator');
    approver = await personWithPermissions(testApp.baseUrl, uploader, { key: 'import-approver', permissions: ['dataImport:view', 'dataImport:create', 'dataImport:approve'], homeCode: 'OAK', organisationWide: true });
    staff = await signIn(testApp.baseUrl, 'staff');
  });
  afterAll(async () => {
    await testApp.close();
    await closeDatabase();
  });

  const upload = (client: ApiClient, entity: string, csv: string, expectedTotal?: number, name = 'data.csv') =>
    client.upload('/imports', { entity, ...(expectedTotal === undefined ? {} : { expectedTotal: String(expectedTotal) }) }, { name, content: csv });

  describe('before anything is uploaded', () => {
    it('describes every kind of record that can be imported, and gives a template for each', async () => {
      const entities = await uploader.get('/imports/entities');
      expect(entities.status).toBe(200);
      expect(entities.body.map((entry: { entity: string }) => entry.entity)).toEqual(expect.arrayContaining(['REGIONS', 'CARE_HOMES', 'USERS', 'COMPLIANCE', 'AUDIT_TEMPLATES', 'ACTIONS', 'RISKS', 'INCIDENTS', 'COMPLAINTS', 'DOCUMENTS', 'TRAINING']));
      expect(entities.body.map((entry: { entity: string }) => entry.entity)).not.toContain('SAFEGUARDING');
      for (const entry of entities.body) {
        const template = await uploader.get(`/imports/templates/${entry.entity}`);
        expect(template.status).toBe(200);
        expect(template.text).toContain(entry.columns[0].label);
      }
    });

    it('keeps imports away from people without the import permissions', async () => {
      expect((await staff.get('/imports')).status).toBe(403);
      expect((await upload(staff, 'REGIONS', regionsCsv)).status).toBe(403);
      const oakfield = await signIn(testApp.baseUrl, 'oakfieldManager');
      expect((await oakfield.get('/imports/entities')).status).toBe(403);
    });

    it('rejects files that are not CSV text, are empty, or are for something that cannot be imported', async () => {
      expect((await upload(uploader, 'REGIONS', 'x', undefined, 'book.xlsx')).status).toBe(400);
      expect((await upload(uploader, 'REGIONS', '')).status).toBe(400);
      expect((await upload(uploader, 'REGIONS', 'Region name,Region code\r\n')).status).toBe(400);
      expect((await upload(uploader, 'SAFEGUARDING', regionsCsv)).status).toBe(400);
      expect((await upload(uploader, 'REGIONS', 'Region name,Region name\r\nA,B')).status).toBe(400);
    });
  });

  describe('regions: the full process', () => {
    it('stores the upload, remembers the matching it guessed, and counts the rows', async () => {
      const created = await upload(uploader, 'REGIONS', regionsCsv, 4);
      expect(created.status).toBe(201);
      regionBatchId = created.body.id;
      expect(created.body.status).toBe('UPLOADED');
      expect(created.body.totalRows).toBe(4);
      expect(created.body.mapping).toMatchObject({ name: 'Region name', code: 'Region code' });
      expect(created.body.sourceColumns).toEqual(['Region name', 'Region code', 'Description']);
    });

    it('will not check the file until the needed columns are matched', async () => {
      expect((await uploader.put(`/imports/${regionBatchId}/mapping`, { mapping: { name: 'Region name' } })).status).toBe(200);
      expect((await uploader.post(`/imports/${regionBatchId}/validate`)).status).toBe(400);
      expect((await uploader.put(`/imports/${regionBatchId}/mapping`, { mapping: { name: 'Region name', code: 'Region code', description: 'Description' } })).status).toBe(200);
    });

    it('checks every row and says what is wrong with each problem row', async () => {
      const checked = await uploader.post(`/imports/${regionBatchId}/validate`);
      expect(checked.status).toBe(200);
      expect(checked.body.status).toBe('VALIDATED');
      expect(checked.body.validRows).toBe(2);
      expect(checked.body.invalidRows).toBe(2);
      const problems = await uploader.get(`/imports/${regionBatchId}/rows`, { status: 'INVALID' });
      const messages = JSON.stringify(problems.body.data);
      expect(messages).toContain('already exists');
      expect(messages).toContain('letters, numbers');
    });

    it('lets the client download the rows that did not make it', async () => {
      const csv = await uploader.get(`/imports/${regionBatchId}/exceptions`);
      expect(csv.status).toBe(200);
      expect(csv.text).toContain('Problems');
      expect(csv.text).toContain('South East again');
      expect(csv.text).not.toContain('Yorkshire');
    });

    it('does not allow importing before approval, and not approval before it has been sent for approval', async () => {
      expect((await approver.post(`/imports/${regionBatchId}/import`)).status).toBe(409);
      expect((await approver.post(`/imports/${regionBatchId}/approve`)).status).toBe(409);
      expect((await uploader.post(`/imports/${regionBatchId}/stage`)).status).toBe(200);
    });

    it('does not let the uploader approve their own file', async () => {
      const result = await uploader.post(`/imports/${regionBatchId}/approve`);
      expect(result.status).toBe(409);
      expect(result.body.message).toContain('cannot approve');
      const detail = await uploader.get(`/imports/${regionBatchId}`);
      expect(detail.body.permissions.canApprove).toBe(false);
    });

    it('lets a colleague approve and import, writing only the valid rows', async () => {
      expect((await approver.post(`/imports/${regionBatchId}/approve`)).status).toBe(200);
      const imported = await approver.post(`/imports/${regionBatchId}/import`);
      expect(imported.status).toBe(200);
      expect(imported.body.status).toBe('IMPORTED');
      expect(imported.body.importedRows).toBe(2);
      const regions = await uploader.get('/regions', { limit: 100 });
      const codes = regions.body.data.map((region: { code: string }) => region.code);
      expect(codes).toEqual(expect.arrayContaining(['YRK', 'WLS']));
      expect(codes.filter((code: string) => code === 'SE')).toHaveLength(1);
      const created = await database().region.findFirstOrThrow({ where: { code: 'YRK' } });
      expect(created.createdBy).toMatchObject({ id: 'import' });
    });

    it('cannot be imported twice', async () => {
      expect((await approver.post(`/imports/${regionBatchId}/import`)).status).toBe(409);
      expect(await database().region.count({ where: { code: 'YRK' } })).toBe(1);
    });

    it('reconciles the totals and then needs a second person to sign off', async () => {
      const detail = await uploader.get(`/imports/${regionBatchId}`);
      expect(detail.body.reconciliation).toMatchObject({ totalRows: 4, expectedTotal: 4, matchesExpected: true, importedRows: 2, skippedRows: 2, accountedFor: true, issues: [] });
      const own = await uploader.post(`/imports/${regionBatchId}/sign-off`, { notes: 'Looks right to me.' });
      expect(own.status).toBe(409);
      const signed = await approver.post(`/imports/${regionBatchId}/sign-off`, { notes: 'Totals agree with the client list: 2 imported, 2 left out for correction.' });
      expect(signed.status).toBe(200);
      expect(signed.body.signedOff).toBe(true);
      expect((await approver.post(`/imports/${regionBatchId}/sign-off`, { notes: 'Again please' })).status).toBe(409);
    });

    it('records the process in the audit log and the batch history', async () => {
      const actions = (await database().auditLog.findMany({ where: { entityType: 'ImportBatch', entityId: regionBatchId } })).map((entry) => entry.action);
      expect(actions).toEqual(expect.arrayContaining(['import.uploaded', 'import.validated', 'import.staged', 'import.approved', 'import.completed', 'import.signed_off']));
      expect(await database().auditLog.count({ where: { action: 'regions.imported', metadata: { path: ['batchId'], equals: regionBatchId } } })).toBe(2);
    });
  });

  describe('sign-off is blocked when the totals do not agree', () => {
    it('refuses to sign off a file when the client expected a different number', async () => {
      const created = await upload(uploader, 'REGIONS', ['Region name,Region code', 'Scotland,SCO'].join('\n'), 5);
      const id = created.body.id;
      await uploader.post(`/imports/${id}/validate`);
      await uploader.post(`/imports/${id}/stage`);
      await approver.post(`/imports/${id}/approve`);
      expect((await approver.post(`/imports/${id}/import`)).status).toBe(200);
      const result = await approver.post(`/imports/${id}/sign-off`, { notes: 'Trying to sign off anyway.' });
      expect(result.status).toBe(409);
      expect(result.body.message).toContain('expected 5');
      expect((await approver.post(`/imports/${id}/sign-off`, { notes: 'Client confirmed it is one record.', expectedTotal: 1 })).status).toBe(200);
    });
  });

  describe('later steps in the order', () => {
    it('warns when people are imported before the homes they point at exist, and names the missing homes', async () => {
      const csv = ['Email,First name,Last name,Role,Access scope,Region or home code', 'ghost@example.org,Gus,Hart,staff_member,CARE_HOME,NOPE'].join('\n');
      const created = await upload(uploader, 'USERS', csv);
      const checked = await uploader.post(`/imports/${created.body.id}/validate`);
      expect(checked.body.invalidRows).toBe(1);
      const rows = await uploader.get(`/imports/${created.body.id}/rows`, { status: 'INVALID' });
      expect(JSON.stringify(rows.body.data)).toContain('Import care homes first');
    });

    it('imports care homes and people without sending anyone an email, and never creates administrators or passwords', async () => {
      const homes = ['Home name,Home code,Region code,Registered beds', 'Cedar View,CED,YRK,30'].join('\n');
      const homeBatch = await upload(uploader, 'CARE_HOMES', homes, 1);
      await uploader.post(`/imports/${homeBatch.body.id}/validate`);
      await uploader.post(`/imports/${homeBatch.body.id}/stage`);
      await approver.post(`/imports/${homeBatch.body.id}/approve`);
      expect((await approver.post(`/imports/${homeBatch.body.id}/import`)).status).toBe(200);

      const people = [
        'Email,First name,Last name,Job title,Role,Access scope,Region or home code',
        'carol.import@example.org,Carol,Import,Care Assistant,staff_member,CARE_HOME,CED',
        'rogue.admin@example.org,Rogue,Admin,Boss,organisation_administrator,ORGANISATION,',
      ].join('\n');
      const tokensBefore = await database().accessToken.count();
      const peopleBatch = await upload(uploader, 'USERS', people, 2);
      const checked = await uploader.post(`/imports/${peopleBatch.body.id}/validate`);
      expect(checked.body.validRows).toBe(1);
      expect(JSON.stringify((await uploader.get(`/imports/${peopleBatch.body.id}/rows`, { status: 'INVALID' })).body.data)).toContain('Administrators cannot be imported');
      await uploader.post(`/imports/${peopleBatch.body.id}/stage`);
      await approver.post(`/imports/${peopleBatch.body.id}/approve`);
      expect((await approver.post(`/imports/${peopleBatch.body.id}/import`)).status).toBe(200);

      const person = await database().user.findFirstOrThrow({ where: { email: 'carol.import@example.org' } });
      expect(person.accountStatus).toBe('INVITED');
      expect(person.passwordHash).toBeNull();
      expect(await database().accessToken.count()).toBe(tokensBefore);
      expect(await database().user.count({ where: { email: 'rogue.admin@example.org' } })).toBe(0);
    });

    it('imports historical incidents, risks and training without raising tasks or notifications', async () => {
      const tasksBefore = await database().task.count();
      const notificationsBefore = await database().notification.count();
      const run = async (entity: string, csv: string) => {
        const batch = await upload(uploader, entity, csv);
        const checked = await uploader.post(`/imports/${batch.body.id}/validate`);
        expect(checked.body.invalidRows).toBe(0);
        await uploader.post(`/imports/${batch.body.id}/stage`);
        await approver.post(`/imports/${batch.body.id}/approve`);
        const imported = await approver.post(`/imports/${batch.body.id}/import`);
        expect(imported.status).toBe(200);
        return imported.body;
      };
      await run('INCIDENTS', ['Title,Care home code,Category,Date and time of incident,Description,Severity,Status,Investigator email,Closed on', 'Old fall in the lounge,OAK,Falls,2025-11-03 14:20,Resident slipped on a rug.,CRITICAL,CLOSED,david.okafor@careplusparadise.test,2025-11-20'].join('\n'));
      await run('RISKS', ['Risk title,Care home code,Category,Description,Risk owner email,Date identified,Likelihood,Impact,Next review date', 'Legacy boiler,OAK,Environment and equipment,Boiler is 18 years old.,david.okafor@careplusparadise.test,2025-06-01,3,4,2026-12-01'].join('\n'));
      await run('TRAINING', ['Person email,Course code,Course name,Valid for (months),Completed on', 'priya.nair@careplusparadise.test,FIRE-SAFETY,Fire safety,12,2026-02-01'].join('\n'));
      expect(await database().task.count()).toBe(tasksBefore);
      expect(await database().notification.count()).toBe(notificationsBefore);
      const incident = await database().incident.findFirstOrThrow({ where: { title: 'Old fall in the lounge' } });
      expect(incident.status).toBe('CLOSED');
      expect(incident.escalatedAt).toBeNull();
      const risk = await database().risk.findFirstOrThrow({ where: { title: 'Legacy boiler' } });
      expect([risk.inherentScore, risk.residualScore]).toEqual([12, 12]);
      const record = await database().trainingRecord.findFirstOrThrow({ where: { source: 'IMPORT' } });
      expect(record.expiresAt?.toISOString().slice(0, 10)).toBe('2027-02-01');
    });

    it('imports a flat audit template as a draft, one row per question', async () => {
      const csv = [
        'Template code,Template name,Section,Question,Answer type,Critical question,Choices',
        'E2E-IPC,E2E imported IPC audit,Hands,Is hand gel available?,YES_NO,yes,',
        'E2E-IPC,E2E imported IPC audit,Hands,How often is the rota checked?,SINGLE_CHOICE,no,Daily:100|Weekly:50|Never:0',
        'E2E-IPC,E2E imported IPC audit,Bins,Are clinical waste bins labelled?,YES_NO_NA,no,',
      ].join('\n');
      const batch = await upload(uploader, 'AUDIT_TEMPLATES', csv, 3);
      expect((await uploader.post(`/imports/${batch.body.id}/validate`)).body.invalidRows).toBe(0);
      await uploader.post(`/imports/${batch.body.id}/stage`);
      await approver.post(`/imports/${batch.body.id}/approve`);
      expect((await approver.post(`/imports/${batch.body.id}/import`)).status).toBe(200);
      const template = await database().auditTemplate.findFirstOrThrow({ where: { code: 'E2E-IPC' }, include: { sections: true, questions: true } });
      expect(template.status).toBe('DRAFT');
      expect(template.sections).toHaveLength(2);
      expect(template.questions).toHaveLength(3);
    });
  });

  describe('rejecting and isolation', () => {
    it('lets a file be rejected with a reason, and then it cannot move on', async () => {
      const created = await upload(uploader, 'REGIONS', ['Region name,Region code', 'Ireland,IRL'].join('\n'));
      const rejected = await uploader.post(`/imports/${created.body.id}/reject`, { reason: 'Wrong file, the client is sending a new one.' });
      expect(rejected.status).toBe(200);
      expect(rejected.body.status).toBe('REJECTED');
      expect((await uploader.post(`/imports/${created.body.id}/validate`)).status).toBe(409);
    });

    it('does not show one organisation\'s imports to another', async () => {
      const { administrator: birch } = await ensureSecondOrganisation(testApp.baseUrl);
      expect((await birch.get(`/imports/${regionBatchId}`)).status).toBe(404);
      expect((await birch.get(`/imports/${regionBatchId}/rows`)).status).toBe(404);
      expect((await birch.get(`/imports/${regionBatchId}/exceptions`)).status).toBe(404);
      expect((await birch.post(`/imports/${regionBatchId}/approve`)).status).toBe(404);
      const listed = await birch.get('/imports', { limit: 100 });
      expect(listed.body.data).toHaveLength(0);
    });
  });
});
