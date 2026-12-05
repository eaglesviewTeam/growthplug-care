import { ApiClient } from './support/api-client';
import { closeDatabase, ensureSecondOrganisation, homeId, signIn } from './support/fixtures';
import { createTestApp, type TestApp } from './support/test-app';

const RUN = Date.now().toString().slice(-6);

describe('care forms: categories, builder, publishing and care home copies', () => {
  let testApp: TestApp;
  let administrator: ApiClient;
  let oakfield: ApiClient;
  let staff: ApiClient;
  let other: ApiClient;
  let oak: string;
  let categoryId: string;
  let formId: string;

  beforeAll(async () => {
    testApp = await createTestApp();
    administrator = await signIn(testApp.baseUrl, 'administrator');
    oakfield = await signIn(testApp.baseUrl, 'oakfieldManager');
    staff = await signIn(testApp.baseUrl, 'staff');
    other = (await ensureSecondOrganisation(testApp.baseUrl)).administrator;
    oak = await homeId('OAK');
  });
  afterAll(async () => {
    await testApp.close();
    await closeDatabase();
  });

  it('lets only people who configure care create categories, and keeps organisation ones from a home manager', async () => {
    expect((await staff.post('/care/forms/categories', { name: 'Nope', careHomeId: oak })).status).toBe(403);
    expect((await oakfield.post('/care/forms/categories', { name: `Org ${RUN}` })).status).toBe(403);
    const created = await administrator.post('/care/forms/categories', { name: `Hearing ${RUN}` });
    expect(created.status).toBe(201);
    categoryId = created.body.find((row: { name: string }) => row.name === `Hearing ${RUN}`).id;
  });

  it('refuses to publish an empty form, then publishes one with questions', async () => {
    const created = await administrator.post('/care/forms', { categoryId, name: `Hearing check ${RUN}`, stage: 'ASSESSMENT', applicability: 'WHEN_SELECTED' });
    expect(created.status).toBe(201);
    formId = created.body.id;
    expect((await administrator.post(`/care/forms/${formId}/publish`)).status).toBe(400);
    const definition = { sections: [{ id: 's1', title: 'Ears', questions: [{ id: 'aid', label: 'Wears a hearing aid?', type: 'YES_NO', required: true }] }] };
    expect((await administrator.patch(`/care/forms/${formId}`, { definition })).status).toBe(200);
    const published = await administrator.post(`/care/forms/${formId}/publish`);
    expect(published.body).toMatchObject({ status: 'PUBLISHED', version: 1 });
  });

  it('gives a home its own copy without changing the organisation form', async () => {
    const copy = await oakfield.post(`/care/forms/${formId}/customise`, { careHomeId: oak });
    expect(copy.status).toBe(201);
    await oakfield.patch(`/care/forms/${copy.body.id}`, { name: `Oakfield hearing ${RUN}` });
    expect((await oakfield.get(`/care/forms?careHomeId=${oak}&search=${RUN}`)).body.data.map((row: { id: string }) => row.id)).toEqual([copy.body.id]);
    expect((await administrator.get(`/care/forms/${formId}`)).body.name).toBe(`Hearing check ${RUN}`);
    expect((await oakfield.patch(`/care/forms/${formId}`, { name: 'Changed' })).status).toBe(403);
  });

  it('hides forms from another organisation', async () => {
    expect((await other.get(`/care/forms/${formId}`)).status).toBe(404);
    expect((await other.post('/care/forms/defaults')).body.added).toBeGreaterThan(0);
  });
});
