import { createZip } from '../../src/reports/helpers/zip.helper';
import { buildFixtureWorkbook, type FixtureCell } from '../../src/imports/helpers/xlsx-fixture.helper';
import { ApiClient } from './support/api-client';
import { closeDatabase, database, ensureSecondOrganisation, personWithPermissions, signIn } from './support/fixtures';
import { createTestApp, type TestApp } from './support/test-app';

type Table = { headers: string[]; rows: FixtureCell[][] };
const XLSX_TYPE = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
const day = (iso: string) => new Date(`${iso}T00:00:00Z`);

/** The same records written as a CSV or an Excel workbook, the way a person would save them. */
function asFile(table: Table, format: 'csv' | 'xlsx', name: string) {
  if (format === 'xlsx') return { name: `${name}.xlsx`, content: buildFixtureWorkbook([{ name: 'Records', rows: [table.headers, ...table.rows] }], { sharedStrings: true }), type: XLSX_TYPE };
  const cell = (value: FixtureCell) => {
    const text = value instanceof Date ? value.toISOString().slice(0, 10) : value === null ? '' : String(value);
    return /[",\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
  };
  return { name: `${name}.csv`, content: [table.headers, ...table.rows].map((row) => row.map(cell).join(',')).join('\r\n'), type: 'text/csv' };
}

/** Phase 6.1 as a person meets it: Excel and CSV uploads, preview, approval by someone else, import, sign-off, rollback, attaching files. */
describe('data import: Excel and CSV, preview, undo and document files', () => {
  let testApp: TestApp;
  let uploader: ApiClient;
  let importer: ApiClient;
  let supervisor: ApiClient;
  let staff: ApiClient;
  let organisationId: string;

  const create = (client: ApiClient, entity: string, file: ReturnType<typeof asFile>, expectedTotal?: number, sheet?: string) =>
    client.upload('/imports', { entity, ...(expectedTotal === undefined ? {} : { expectedTotal: String(expectedTotal) }), ...(sheet ? { sheet } : {}) }, file);

  /** Upload, check, send for approval, approve and import: the whole path, by three different people. */
  async function runThrough(entity: string, file: ReturnType<typeof asFile>, expectedTotal?: number) {
    const created = await create(uploader, entity, file, expectedTotal);
    expect(created.status).toBe(201);
    const id: string = created.body.id;
    const checked = await uploader.post(`/imports/${id}/validate`);
    expect(checked.status).toBe(200);
    expect((await uploader.post(`/imports/${id}/stage`)).status).toBe(200);
    expect((await supervisor.post(`/imports/${id}/approve`)).status).toBe(200);
    const imported = await importer.post(`/imports/${id}/import`);
    expect(imported.status).toBe(200);
    return { id, created: created.body, checked: checked.body, imported: imported.body };
  }

  beforeAll(async () => {
    testApp = await createTestApp();
    uploader = await signIn(testApp.baseUrl, 'administrator');
    const permissions = ['dataImport:view', 'dataImport:create', 'dataImport:approve'];
    importer = await personWithPermissions(testApp.baseUrl, uploader, { key: 'wizard-importer', permissions, homeCode: 'OAK', organisationWide: true });
    supervisor = await personWithPermissions(testApp.baseUrl, uploader, { key: 'wizard-supervisor', permissions, homeCode: 'OAK', organisationWide: true });
    staff = await signIn(testApp.baseUrl, 'staff');
    organisationId = (await database().careHome.findFirstOrThrow({ where: { code: 'OAK' } })).organisationId;
  });
  afterAll(async () => {
    await testApp.close();
    await closeDatabase();
  });

  describe('templates and choosing a sheet', () => {
    it('downloads an Excel template with an Instructions sheet, and the same file uploads back with no editing', async () => {
      const download = await uploader.download('/imports/templates/REGIONS?format=xlsx&example=true');
      expect(download.status).toBe(200);
      expect(download.contentType).toContain('spreadsheetml');
      expect(download.bytes.subarray(0, 2).toString()).toBe('PK');
      const inspected = await uploader.upload('/imports/inspect', {}, { name: 'regions-template.xlsx', content: download.bytes, type: XLSX_TYPE });
      expect(inspected.status).toBe(200);
      expect(inspected.body).toMatchObject({ sheetNames: ['Records', 'Instructions'], sheetName: 'Records', rowCount: 1 });
      expect(inspected.body.columns).toEqual(expect.arrayContaining(['Region name', 'Region code']));
    });

    it('serves a CSV template when asked, and every entity has an Excel one', async () => {
      expect((await uploader.get('/imports/templates/CARE_HOMES?format=csv')).text).toContain('Home name');
      for (const entity of ['REGIONS', 'CARE_HOMES', 'USERS', 'COMPLIANCE', 'AUDIT_TEMPLATES', 'ACTIONS', 'RISKS', 'INCIDENTS', 'COMPLAINTS', 'DOCUMENTS', 'TRAINING']) {
        const file = await uploader.download(`/imports/templates/${entity}?format=xlsx`);
        expect(file.status).toBe(200);
        expect(file.bytes.length).toBeGreaterThan(500);
      }
      expect((await uploader.get('/imports/templates/REGIONS?format=pdf')).status).toBe(400);
    });

    it('lists the sheets of a workbook so the right one can be picked, and reads the chosen sheet', async () => {
      const workbook = buildFixtureWorkbook([
        { name: 'Notes', rows: [['Read me first']] },
        { name: 'Regions', rows: [['Region name', 'Region code'], ['Picker Land', 'PKR']] },
        { name: 'Other', rows: [['Region name', 'Region code'], ['Wrong Place', 'WRG']] },
      ]);
      const file = { name: 'many-sheets.xlsx', content: workbook, type: XLSX_TYPE };
      const first = await uploader.upload('/imports/inspect', {}, file);
      expect(first.body.sheetNames).toEqual(['Notes', 'Regions', 'Other']);
      expect(first.body.sheetName).toBe('Notes');
      const chosen = await uploader.upload('/imports/inspect', { sheet: 'Regions' }, file);
      expect(chosen.body).toMatchObject({ sheetName: 'Regions', rowCount: 1, columns: ['Region name', 'Region code'] });
      expect((await uploader.upload('/imports/inspect', { sheet: 'Missing' }, file)).status).toBe(400);
      const batch = await create(uploader, 'REGIONS', file, 1, 'Other');
      expect(batch.status).toBe(201);
      expect(batch.body.sheetName).toBe('Other');
      expect(batch.body.sourceColumns).toEqual(['Region name', 'Region code']);
      await uploader.post(`/imports/${batch.body.id}/reject`, { reason: 'Only testing the sheet picker.' });
    });
  });

  describe('files that are refused', () => {
    it('explains what to do instead of accepting them', async () => {
      const bomb = createZip([{ name: 'xl/workbook.xml', content: Buffer.alloc(8 * 1024 * 1024, 'a') }]);
      expect((await create(uploader, 'REGIONS', { name: 'bomb.xlsx', content: bomb, type: XLSX_TYPE })).status).toBe(400);
      const macro = buildFixtureWorkbook([{ name: 'S', rows: [['Region name', 'Region code'], ['X', 'XX']] }], { extraFiles: [{ name: 'xl/vbaProject.bin', content: 'x' }] });
      const refused = await create(uploader, 'REGIONS', { name: 'macro.xlsx', content: macro, type: XLSX_TYPE });
      expect(refused.status).toBe(400);
      expect(refused.body.message).toContain('Macro-enabled');
      const old = await create(uploader, 'REGIONS', { name: 'old.xls', content: 'x', type: 'application/vnd.ms-excel' });
      expect(old.status).toBe(400);
      expect(old.body.message).toContain('.xlsx');
      expect((await create(uploader, 'REGIONS', { name: 'notes.docx', content: 'x', type: 'application/msword' })).status).toBe(400);
      expect((await create(uploader, 'REGIONS', { name: 'empty.xlsx', content: buildFixtureWorkbook([{ name: 'S', rows: [] }]), type: XLSX_TYPE })).status).toBe(400);
    });
  });

  const entities: Array<{ entity: string; table: (suffix: string) => Table; assert: (suffix: string) => Promise<void> }> = [
    {
      entity: 'REGIONS',
      table: (suffix) => ({ headers: ['Region name', 'Region code', 'Description'], rows: [[`Wizard North ${suffix}`, `WN${suffix}`, 'First'], [`Wizard South ${suffix}`, `WS${suffix}`, null], [`Duplicate ${suffix}`, `WN${suffix}`, 'Same code as the first row']] }),
      assert: async (suffix) => {
        const rows = await database().region.findMany({ where: { code: { in: [`WN${suffix}`, `WS${suffix}`] } } });
        expect(rows).toHaveLength(2);
        expect(rows[0].createdBy).toMatchObject({ id: 'import' });
      },
    },
    {
      entity: 'CARE_HOMES',
      table: (suffix) => ({ headers: ['Home name', 'Home code', 'Region code', 'Registered beds', 'Opening date'], rows: [[`Wizard House ${suffix}`, `WH${suffix}`, `WN${suffix}`, 32, day('2015-09-14')], [`Wizard Court ${suffix}`, `WC${suffix}`, `WS${suffix}`, 18, day('2020-01-31')], [`Bad Home ${suffix}`, `BAD${suffix}`, 'NOWHERE', 10, null]] }),
      assert: async (suffix) => {
        const home = await database().careHome.findFirstOrThrow({ where: { code: `WH${suffix}` } });
        expect(home.registeredBeds).toBe(32);
        expect(home.openingDate?.toISOString().slice(0, 10)).toBe('2015-09-14');
      },
    },
    {
      entity: 'USERS',
      table: (suffix) => ({
        headers: ['Email', 'First name', 'Last name', 'Job title', 'Role', 'Access scope', 'Region or home code'],
        rows: [[`wizard.one.${suffix}@example.org`, 'Wanda', 'One', 'Care Assistant', 'staff_member', 'CARE_HOME', `WH${suffix}`], [`wizard.two.${suffix}@example.org`, 'Walt', 'Two', 'Cook', 'staff_member', 'CARE_HOME', `WC${suffix}`], ['not-an-email', 'Bad', 'Row', null, 'staff_member', 'CARE_HOME', `WH${suffix}`]],
      }),
      assert: async (suffix) => {
        const person = await database().user.findFirstOrThrow({ where: { email: `wizard.one.${suffix}@example.org` } });
        expect(person.accountStatus).toBe('INVITED');
        expect(person.passwordHash).toBeNull();
      },
    },
    {
      entity: 'RISKS',
      table: (suffix) => ({
        headers: ['Risk title', 'Care home code', 'Category', 'Description', 'Risk owner email', 'Date identified', 'Likelihood', 'Impact', 'Next review date'],
        rows: [[`Wizard hazard ${suffix}`, `WH${suffix}`, 'Health and safety', 'A made-up hazard for the test.', 'david.okafor@careplusparadise.test', day('2026-01-15'), 3, 4, day('2027-01-15')], [`Wizard bad ${suffix}`, `WH${suffix}`, 'Health and safety', 'Likelihood is out of range.', 'david.okafor@careplusparadise.test', day('2026-01-15'), 9, 4, day('2027-01-15')]],
      }),
      assert: async (suffix) => {
        const risk = await database().risk.findFirstOrThrow({ where: { title: `Wizard hazard ${suffix}` } });
        expect([risk.likelihood, risk.impact, risk.inherentScore]).toEqual([3, 4, 12]);
        expect(risk.identifiedAt.toISOString().slice(0, 10)).toBe('2026-01-15');
      },
    },
    {
      entity: 'DOCUMENTS',
      table: (suffix) => ({
        headers: ['Title', 'Category', 'Care home code', 'Status', 'Effective date', 'File name', 'Version'],
        rows: [[`Wizard policy ${suffix}`, 'Wizard policies', `WH${suffix}`, 'PUBLISHED', day('2026-02-01'), `wizard-policy-${suffix}.pdf`, '2.0'], [`Wizard procedure ${suffix}`, 'Wizard policies', null, 'PUBLISHED', day('2026-02-01'), `Wizard-Procedure-${suffix}.PDF`, '1.0'], [`Wizard no date ${suffix}`, 'Wizard policies', null, 'PUBLISHED', null, null, null]],
      }),
      assert: async (suffix) => {
        const document = await database().document.findFirstOrThrow({ where: { title: `Wizard policy ${suffix}` }, include: { versions: true } });
        expect(document.status).toBe('PUBLISHED');
        expect(document.versions[0].versionLabel).toBe('2.0');
        expect(document.versions[0].evidenceId).toBeNull();
      },
    },
  ];

  describe.each(['csv', 'xlsx'] as const)('the full process from a %s file', (format) => {
    const suffix = format === 'csv' ? '1' : '2';
    it.each(entities)('$entity: upload, check, preview, approve, import and sign off', async ({ entity, table, assert }) => {
      const data = table(suffix);
      const file = asFile(data, format, `${entity.toLowerCase()}-${suffix}`);
      const created = await create(uploader, entity, file, data.rows.length);
      expect(created.status).toBe(201);
      expect(created.body.totalRows).toBe(data.rows.length);
      expect(created.body.sheetName).toBe(format === 'xlsx' ? 'Records' : null);
      const id: string = created.body.id;

      const checked = await uploader.post(`/imports/${id}/validate`);
      expect(checked.body.validRows).toBe(entity === 'DOCUMENTS' ? 2 : data.rows.length - 1);
      expect(checked.body.invalidRows).toBe(entity === 'DOCUMENTS' ? 1 : 1);

      // The preview names what would happen and writes nothing.
      const before = await database().importRow.count({ where: { batchId: id, status: 'IMPORTED' } });
      const preview = await uploader.post(`/imports/${id}/preview`);
      expect(preview.status).toBe(200);
      expect(preview.body).toMatchObject({ willCreate: checked.body.validRows, willSkip: checked.body.invalidRows, totalRows: data.rows.length });
      expect(preview.body.rows.filter((row: { action: string }) => row.action === 'CREATE')).toHaveLength(checked.body.validRows);
      expect(await database().importRow.count({ where: { batchId: id, status: 'IMPORTED' } })).toBe(before);

      // Problem rows can be downloaded to correct and send again.
      const exceptions = await uploader.get(`/imports/${id}/exceptions`);
      expect(exceptions.status).toBe(200);
      expect(exceptions.text).toContain('Problems');

      expect((await uploader.post(`/imports/${id}/stage`)).status).toBe(200);
      expect((await uploader.post(`/imports/${id}/approve`)).status).toBe(409);
      expect((await supervisor.post(`/imports/${id}/approve`)).status).toBe(200);
      const imported = await importer.post(`/imports/${id}/import`);
      expect(imported.status).toBe(200);
      expect(imported.body.importedRows).toBe(checked.body.validRows);
      await assert(suffix);

      // Preview is refused once the file has gone in.
      expect((await uploader.post(`/imports/${id}/preview`)).status).toBe(409);
      const detail = await uploader.get(`/imports/${id}`);
      expect(detail.body.reconciliation).toMatchObject({ accountedFor: true, matchesExpected: true, issues: [] });
      expect((await importer.post(`/imports/${id}/sign-off`, { notes: 'Totals agree with the source list.' })).status).toBe(200);
    });
  });

  describe('documents: attaching the files afterwards', () => {
    let documentBatchId: string;
    const suffix = '2';

    it('lists the documents that still need a file, and refuses before the import has run', async () => {
      const batches = await uploader.get('/imports', { entity: 'DOCUMENTS', limit: 20 });
      documentBatchId = batches.body.data.find((batch: { fileName: string }) => batch.fileName.startsWith('documents-2')).id;
      const status = await uploader.get(`/imports/${documentBatchId}/attachments`);
      expect(status.body).toMatchObject({ documentsTotal: 2, withFile: 0, withoutFileName: 0 });
      expect(status.body.awaitingFile.map((entry: { fileName: string }) => entry.fileName).sort()).toEqual([`Wizard-Procedure-${suffix}.PDF`, `wizard-policy-${suffix}.pdf`]);

      const early = await create(uploader, 'REGIONS', asFile({ headers: ['Region name', 'Region code'], rows: [['Early', 'ERL']] }, 'csv', 'early'));
      expect((await uploader.get(`/imports/${early.body.id}/attachments`)).status).toBe(400);
      const documents = await create(uploader, 'DOCUMENTS', asFile({ headers: ['Title', 'Category', 'Status', 'Effective date', 'File name'], rows: [['Not yet imported', 'Wizard policies', 'PUBLISHED', day('2026-02-01'), 'not-yet.pdf']] }, 'csv', 'documents-early'));
      expect((await uploader.get(`/imports/${documents.body.id}/attachments`)).status).toBe(409);
      expect((await uploader.uploadMany(`/imports/${documents.body.id}/attachments`, 'files', [{ name: 'not-yet.pdf', content: '%PDF-1.4', type: 'application/pdf' }])).status).toBe(409);
      await uploader.post(`/imports/${documents.body.id}/reject`, { reason: 'Only testing.' });
      await uploader.post(`/imports/${early.body.id}/reject`, { reason: 'Only testing.' });
    });

    it('matches files to documents by name ignoring capital letters, and reports the rest', async () => {
      const result = await uploader.uploadMany(`/imports/${documentBatchId}/attachments`, 'files', [
        { name: `WIZARD-POLICY-${suffix}.PDF`, content: '%PDF-1.4 policy', type: 'application/pdf' },
        { name: `elsewhere/Wizard-Procedure-${suffix}.pdf`, content: '%PDF-1.4 procedure', type: 'application/pdf' },
        { name: 'nobody-wants-this.pdf', content: '%PDF-1.4 stray', type: 'application/pdf' },
        { name: 'program.exe', content: 'MZ', type: 'application/x-msdownload' },
      ]);
      expect(result.status).toBe(201);
      expect(result.body.matched.map((entry: { fileName: string }) => entry.fileName)).toHaveLength(2);
      expect(result.body.unmatchedFiles).toEqual(['nobody-wants-this.pdf']);
      expect(result.body.rejectedFiles.map((entry: { fileName: string }) => entry.fileName)).toEqual(['program.exe']);
      expect(result.body.stillAwaitingFile).toBe(0);
      const versions = await database().documentVersion.findMany({ where: { document: { title: { in: [`Wizard policy ${suffix}`, `Wizard procedure ${suffix}`] } } } });
      expect(versions.every((version) => !!version.evidenceId)).toBe(true);
      const evidence = await database().evidence.findMany({ where: { id: { in: versions.map((version) => version.evidenceId as string) } } });
      expect(evidence.every((row) => row.linkedEntityType === 'DocumentVersion' && row.deletedAt === null)).toBe(true);
    });

    it('never replaces a file a document already has', async () => {
      const again = await uploader.uploadMany(`/imports/${documentBatchId}/attachments`, 'files', [{ name: `wizard-policy-${suffix}.pdf`, content: '%PDF-1.4 different', type: 'application/pdf' }]);
      expect(again.body.matched).toEqual([]);
      expect(again.body.alreadyHadFile).toHaveLength(1);
      const version = await database().documentVersion.findFirstOrThrow({ where: { document: { title: `Wizard policy ${suffix}` } } });
      const stored = await database().evidence.findFirstOrThrow({ where: { id: version.evidenceId as string } });
      expect(stored.sizeBytes).toBe('%PDF-1.4 policy'.length);
    });

    it('is closed to people without the import permissions', async () => {
      expect((await staff.get(`/imports/${documentBatchId}/attachments`)).status).toBe(403);
      expect((await staff.uploadMany(`/imports/${documentBatchId}/attachments`, 'files', [{ name: 'a.pdf', content: 'x' }])).status).toBe(403);
    });
  });

  describe('undoing an import', () => {
    let regionBatch: string;
    let homeBatch: string;

    it('is refused for the uploader and for the person who ran the import, and offered to someone else', async () => {
      const run = await runThrough('REGIONS', asFile({ headers: ['Region name', 'Region code'], rows: [['Undo East', 'UNE'], ['Undo West', 'UNW']] }, 'xlsx', 'undo-regions'), 2);
      regionBatch = run.id;
      expect((await uploader.get(`/imports/${regionBatch}`)).body.permissions.canRollback).toBe(false);
      const own = await uploader.post(`/imports/${regionBatch}/rollback`, { reason: 'I want it gone, please.' });
      expect(own.status).toBe(409);
      expect(own.body.message).toContain('uploaded');
      const ranIt = await importer.post(`/imports/${regionBatch}/rollback`, { reason: 'I want it gone, please.' });
      expect(ranIt.status).toBe(409);
      expect(ranIt.body.message).toContain('ran the import');
      const check = await supervisor.get(`/imports/${regionBatch}/rollback`);
      expect(check.body).toMatchObject({ allowed: true, recordCount: 2, blockers: [] });
      expect((await supervisor.get(`/imports/${regionBatch}`)).body.permissions.canRollback).toBe(true);
      expect((await staff.get(`/imports/${regionBatch}/rollback`)).status).toBe(403);
    });

    it('needs a reason', async () => {
      expect((await supervisor.post(`/imports/${regionBatch}/rollback`, { reason: 'short' })).status).toBe(400);
      expect((await supervisor.post(`/imports/${regionBatch}/rollback`, {})).status).toBe(400);
    });

    it('refuses while something has been built on what was imported, and says which record and why', async () => {
      const homes = await runThrough('CARE_HOMES', asFile({ headers: ['Home name', 'Home code', 'Region code'], rows: [['Undo House', 'UNH', 'UNE']] }, 'csv', 'undo-homes'), 1);
      homeBatch = homes.id;
      const home = await database().careHome.findFirstOrThrow({ where: { code: 'UNH' } });
      const resident = await database().resident.create({ data: { organisationId, careHomeId: home.id, reference: 'RES-E2E-UNDO', firstName: 'Test', lastName: 'Person' } });
      const blocked = await supervisor.post(`/imports/${homeBatch}/rollback`, { reason: 'Imported the wrong homes.' });
      expect(blocked.status).toBe(409);
      expect(blocked.body.message).toContain('Undo House (UNH)');
      expect(blocked.body.message).toContain('1 resident');
      expect(blocked.body.blockers).toEqual([{ record: 'Undo House (UNH)', reason: expect.stringContaining('resident') }]);
      expect(await database().careHome.count({ where: { id: home.id, deletedAt: null } })).toBe(1);

      // The region the home sits in cannot go while the home is there.
      const regionCheck = await supervisor.get(`/imports/${regionBatch}/rollback`);
      expect(regionCheck.body.allowed).toBe(false);
      expect(JSON.stringify(regionCheck.body.blockers)).toContain('care home');

      await database().resident.update({ where: { id: resident.id }, data: { deletedAt: new Date() } });
      expect((await supervisor.get(`/imports/${homeBatch}/rollback`)).body.allowed).toBe(true);
    });

    it('removes what the import created, frees the codes, and records it', async () => {
      const done = await supervisor.post(`/imports/${homeBatch}/rollback`, { reason: 'Imported the wrong homes.' });
      expect(done.status).toBe(200);
      expect(done.body).toMatchObject({ status: 'REJECTED', rolledBack: true, importedRows: 0 });
      expect(done.body.signOffNotes).toBe('ROLLED BACK: Imported the wrong homes.');
      const home = await database().careHome.findFirstOrThrow({ where: { name: 'Undo House' } });
      expect(home.deletedAt).not.toBeNull();
      expect(home.deletedBy).toMatchObject({ name: expect.any(String) });
      expect(home.code).toContain('~rolled-back-');
      expect(await database().auditLog.count({ where: { action: 'care_homes.import_rolled_back' } })).toBe(1);
      expect(await database().auditLog.count({ where: { action: 'import.rolled_back', entityId: homeBatch } })).toBe(1);
      expect((await supervisor.post(`/imports/${homeBatch}/rollback`, { reason: 'Again, please.' })).status).toBe(409);
      expect(await database().importRow.count({ where: { batchId: homeBatch, status: 'IMPORTED' } })).toBe(0);

      // With the home gone, the regions can be undone too, and the same file can be imported again.
      expect((await supervisor.post(`/imports/${regionBatch}/rollback`, { reason: 'Whole set was wrong.' })).status).toBe(200);
      expect(await database().region.count({ where: { code: 'UNE', deletedAt: null } })).toBe(0);
      const again = await runThrough('REGIONS', asFile({ headers: ['Region name', 'Region code'], rows: [['Undo East', 'UNE'], ['Undo West', 'UNW']] }, 'csv', 'undo-regions-again'), 2);
      expect(again.imported.importedRows).toBe(2);
      expect(await database().region.count({ where: { code: 'UNE', deletedAt: null } })).toBe(1);
    });

    it('is refused when an imported record has been edited since', async () => {
      const run = await runThrough('RISKS', asFile({ headers: ['Risk title', 'Care home code', 'Category', 'Description', 'Risk owner email', 'Date identified', 'Likelihood', 'Impact', 'Next review date'], rows: [['Undo risk', 'OAK', 'Health and safety', 'To be undone.', 'david.okafor@careplusparadise.test', day('2026-01-15'), 2, 2, day('2027-01-15')]] }, 'xlsx', 'undo-risks'), 1);
      expect((await supervisor.get(`/imports/${run.id}/rollback`)).body.allowed).toBe(true);
      const risk = await database().risk.findFirstOrThrow({ where: { title: 'Undo risk' } });
      await database().risk.update({ where: { id: risk.id }, data: { description: 'Edited by a person after the import.' } });
      const blocked = await supervisor.post(`/imports/${run.id}/rollback`, { reason: 'Imported by mistake.' });
      expect(blocked.status).toBe(409);
      expect(blocked.body.blockers[0].reason).toContain('edited');
      expect(await database().risk.count({ where: { id: risk.id, deletedAt: null } })).toBe(1);
    });

    it('is refused once the seven days have passed', async () => {
      const run = await runThrough('REGIONS', asFile({ headers: ['Region name', 'Region code'], rows: [['Old Region', 'OLD']] }, 'csv', 'old-region'), 1);
      await database().importBatch.update({ where: { id: run.id }, data: { importedAt: new Date(Date.now() - 8 * 86_400_000) } });
      const late = await supervisor.post(`/imports/${run.id}/rollback`, { reason: 'Too late to undo this.' });
      expect(late.status).toBe(409);
      expect(late.body.message).toContain('7 days');
      expect((await supervisor.get(`/imports/${run.id}`)).body.permissions.canRollback).toBe(false);
    });

    it('removes people who have not been invited yet, and keeps hold of anyone who has signed in', async () => {
      const homes = await runThrough('CARE_HOMES', asFile({ headers: ['Home name', 'Home code'], rows: [['People House', 'PPH']] }, 'csv', 'people-home'), 1);
      const people = await runThrough('USERS', asFile({ headers: ['Email', 'First name', 'Last name', 'Role', 'Access scope', 'Region or home code'], rows: [['undo.one@example.org', 'Una', 'One', 'staff_member', 'CARE_HOME', 'PPH'], ['undo.two@example.org', 'Uri', 'Two', 'staff_member', 'CARE_HOME', 'PPH']] }, 'xlsx', 'undo-people'), 2);
      // The home cannot be undone while people have access to it.
      expect(JSON.stringify((await supervisor.get(`/imports/${homes.id}/rollback`)).body.blockers)).toContain('people with access');
      await database().user.update({ where: { email: 'undo.two@example.org' }, data: { accountStatus: 'ACTIVE', lastLoginAt: new Date() } });
      const blocked = await supervisor.post(`/imports/${people.id}/rollback`, { reason: 'Imported the wrong people.' });
      expect(blocked.status).toBe(409);
      expect(blocked.body.message).toContain('undo.two@example.org');
      await database().user.update({ where: { email: 'undo.two@example.org' }, data: { accountStatus: 'INVITED', lastLoginAt: null } });
      await database().user.updateMany({ where: { email: { in: ['undo.one@example.org', 'undo.two@example.org'] } }, data: { updatedAt: new Date(Date.now() - 60_000) } });
      // Put them back exactly as the import left them (invited, never signed in, not edited since): now it can go.
      expect((await supervisor.post(`/imports/${people.id}/rollback`, { reason: 'Imported the wrong people.' })).status).toBe(200);
    });

    it('removes documents together with the files attached through the import', async () => {
      const run = await runThrough('DOCUMENTS', asFile({ headers: ['Title', 'Category', 'Status', 'Effective date', 'File name'], rows: [['Undo policy', 'Wizard policies', 'PUBLISHED', day('2026-02-01'), 'undo-policy.pdf']] }, 'csv', 'undo-documents'), 1);
      const attached = await importer.uploadMany(`/imports/${run.id}/attachments`, 'files', [{ name: 'Undo-Policy.pdf', content: '%PDF-1.4 undo', type: 'application/pdf' }]);
      expect(attached.body.matched).toHaveLength(1);
      expect((await supervisor.post(`/imports/${run.id}/rollback`, { reason: 'Wrong policies uploaded.' })).status).toBe(200);
      const document = await database().document.findFirstOrThrow({ where: { title: 'Undo policy' }, include: { versions: true } });
      expect(document.deletedAt).not.toBeNull();
      const evidence = await database().evidence.findFirstOrThrow({ where: { id: document.versions[0].evidenceId as string } });
      expect(evidence.deletedAt).not.toBeNull();
    });

    it('removes training records for good and leaves the courses', async () => {
      const run = await runThrough('TRAINING', asFile({ headers: ['Person email', 'Course code', 'Course name', 'Valid for (months)', 'Completed on'], rows: [['priya.nair@careplusparadise.test', 'UNDO-COURSE', 'Undo course', 12, day('2026-03-01')]] }, 'xlsx', 'undo-training'), 1);
      expect(await database().trainingRecord.count({ where: { source: 'IMPORT', course: { code: 'UNDO-COURSE' } } })).toBe(1);
      expect((await supervisor.post(`/imports/${run.id}/rollback`, { reason: 'Wrong completion date used.' })).status).toBe(200);
      expect(await database().trainingRecord.count({ where: { course: { code: 'UNDO-COURSE' } } })).toBe(0);
      expect(await database().trainingCourse.count({ where: { code: 'UNDO-COURSE', deletedAt: null } })).toBe(1);
    });
  });

  describe('other organisations', () => {
    it('cannot preview, undo or attach files to this organisation\'s imports', async () => {
      const { administrator: birch } = await ensureSecondOrganisation(testApp.baseUrl);
      const batch = await database().importBatch.findFirstOrThrow({ where: { organisationId, status: 'IMPORTED' } });
      expect((await birch.post(`/imports/${batch.id}/preview`)).status).toBe(404);
      expect((await birch.get(`/imports/${batch.id}/rollback`)).status).toBe(404);
      expect((await birch.post(`/imports/${batch.id}/rollback`, { reason: 'Not mine to undo.' })).status).toBe(404);
      expect((await birch.get(`/imports/${batch.id}/attachments`)).status).toBe(404);
      expect((await birch.uploadMany(`/imports/${batch.id}/attachments`, 'files', [{ name: 'x.pdf', content: 'x' }])).status).toBe(404);
    });
  });
});
