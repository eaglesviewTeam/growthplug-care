import { ApiClient } from './support/api-client';
import { PEOPLE, closeDatabase, database, isoDate, ensureSecondOrganisation, homeId, signIn } from './support/fixtures';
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

describe('care journey: applicable forms, carer submissions and approval', () => {
  let testApp: TestApp;
  let oakfield: ApiClient;
  let staff: ApiClient;
  let residentId: string;
  let carerId: string;
  const answers = { washing: 'Independent', dressing: 'Needs prompting', oral: 'Independent' };

  beforeAll(async () => {
    testApp = await createTestApp();
    oakfield = await signIn(testApp.baseUrl, 'oakfieldManager');
    staff = await signIn(testApp.baseUrl, 'staff');
    // A resident of their own, so the demo records of the seeded residents do not affect these checks.
    const home = await database().careHome.findUniqueOrThrow({ where: { id: await homeId('OAK') } });
    residentId = (await database().resident.create({ data: { organisationId: home.organisationId, careHomeId: home.id, reference: `RES-FORM-${Date.now().toString().slice(-8)}`, firstName: 'Nora', lastName: 'Newcomer', status: 'ADMITTED' } })).id;
    carerId = (await database().user.findFirstOrThrow({ where: { email: PEOPLE.staff } })).id;
    await oakfield.post('/care/assignments', { userId: carerId, residentIds: [residentId] });
  });
  afterAll(async () => {
    await testApp.close();
    await closeDatabase();
  });

  it('applies mobility forms only to residents who are switched on for them', async () => {
    const before = (await oakfield.get(`/care/residents/${residentId}/journey`)).body.forms.find((form: { key: string }) => form.key === 'mobility-aids');
    expect(before.applies).toBe(false);
    expect((await staff.put(`/care/residents/${residentId}/forms/mobility-aids`, { applies: true })).status).toBe(403);
    const after = await oakfield.put(`/care/residents/${residentId}/forms/mobility-aids`, { applies: true });
    expect(after.body.forms.find((form: { key: string }) => form.key === 'mobility-aids').applies).toBe(true);
  });

  it('holds a carer submission until a manager approves it', async () => {
    expect((await staff.post(`/care/residents/${residentId}/forms/personal-care/responses`, { answers: {} })).status).toBe(400);
    const submitted = await staff.post(`/care/residents/${residentId}/forms/personal-care/responses`, { answers });
    expect(submitted.body.status).toBe('PENDING');
    expect((await staff.post(`/care/responses/${submitted.body.id}/decide`, { decision: 'APPROVE' })).status).toBe(403);
    const approved = await oakfield.post(`/care/responses/${submitted.body.id}/decide`, { decision: 'APPROVE' });
    expect(approved.body.status).toBe('APPROVED');
  });

  it('keeps medication changes away from carers', async () => {
    expect((await staff.post(`/care/residents/${residentId}/medications`, { name: 'Paracetamol' })).status).toBe(403);
    expect((await oakfield.post(`/care/residents/${residentId}/medications`, { name: 'Paracetamol', dose: '500mg' })).status).toBe(201);
  });
});

describe('assignments and daily care: carers see their own residents only', () => {
  let testApp: TestApp;
  let administrator: ApiClient;
  let oakfield: ApiClient;
  let staff: ApiClient;
  let carerId: string;
  let residentId: string;
  let activityId: string;

  beforeAll(async () => {
    testApp = await createTestApp();
    administrator = await signIn(testApp.baseUrl, 'administrator');
    oakfield = await signIn(testApp.baseUrl, 'oakfieldManager');
    staff = await signIn(testApp.baseUrl, 'staff');
    carerId = (await database().user.findFirstOrThrow({ where: { email: PEOPLE.staff } })).id;
    const oak = await homeId('OAK');
    const home = await database().careHome.findUniqueOrThrow({ where: { id: oak } });
    const reference = `RES-E2E-${Date.now().toString().slice(-8)}`;
    residentId = (await database().resident.create({ data: { organisationId: home.organisationId, careHomeId: oak, reference, firstName: 'Ada', lastName: 'Assignment', status: 'ADMITTED' } })).id;
  });
  afterAll(async () => {
    await testApp.close();
    await closeDatabase();
  });

  it('hides an unassigned resident from a carer until a manager assigns them', async () => {
    expect((await staff.get(`/care/residents/${residentId}/summary`)).status).toBe(404);
    expect((await staff.post('/care/assignments', { userId: carerId, residentIds: [residentId] })).status).toBe(403);
    expect((await oakfield.post('/care/assignments', { userId: carerId, residentIds: [residentId] })).body.assigned).toBe(1);
    expect((await staff.get(`/care/residents/${residentId}/summary`)).status).toBe(200);
  });

  it('puts approved activities on the carer day and records each once', async () => {
    const plan = await oakfield.post('/care/plans', { residentId, domain: 'Other', title: 'Morning routine' });
    const activities = await oakfield.post(`/care/plans/${plan.body.id}/activities`, { title: 'Bathing before breakfast', dueTime: '09:00', days: [0, 1, 2, 3, 4, 5, 6] });
    activityId = activities.body[0].id;
    expect((await staff.post(`/care/activities/${activityId}/log`, { outcome: 'DONE' })).status).toBe(404);
    expect((await administrator.post(`/care/plans/${plan.body.id}/approve`, { reviewDate: isoDate(28) })).status).toBe(200);
    expect((await oakfield.post(`/care/plans/${plan.body.id}/activities`, { title: 'Late change', days: [1] })).status).toBe(409);
    expect((await staff.post(`/care/activities/${activityId}/log`, { outcome: 'REFUSED' })).status).toBe(400);
    const day = await staff.post(`/care/activities/${activityId}/log`, { outcome: 'DONE' });
    const mine = day.body.residents.find((row: { resident: { id: string } }) => row.resident.id === residentId);
    expect(mine.activities.find((row: { id: string }) => row.id === activityId).state).toBe('DONE');
    expect((await oakfield.post(`/care/activities/${activityId}/log`, { outcome: 'DONE' })).status).toBe(409);
  });
});

describe('shifts and handover', () => {
  let testApp: TestApp;
  let oakfield: ApiClient;
  let staff: ApiClient;
  let oak: string;
  let carerId: string;
  let residentId: string;

  beforeAll(async () => {
    testApp = await createTestApp();
    oakfield = await signIn(testApp.baseUrl, 'oakfieldManager');
    staff = await signIn(testApp.baseUrl, 'staff');
    oak = await homeId('OAK');
    carerId = (await database().user.findFirstOrThrow({ where: { email: PEOPLE.staff } })).id;
    // The demo rota puts the carer on shift today; this test rosters them itself.
    await database().rotaShift.deleteMany({ where: { userId: carerId, shiftDate: new Date(isoDate(0)) } });
    const home = await database().careHome.findUniqueOrThrow({ where: { id: oak } });
    residentId = (await database().resident.create({ data: { organisationId: home.organisationId, careHomeId: oak, reference: `RES-SHIFT-${Date.now().toString().slice(-8)}`, firstName: 'Cyril', lastName: 'Cover', status: 'ADMITTED' } })).id;
  });
  afterAll(async () => {
    await testApp.close();
    await closeDatabase();
  });

  it('gives a carer the residents of their published shift, and refuses overlapping shifts', async () => {
    const shift = { careHomeId: oak, userIds: [carerId], date: isoDate(0), startTime: '00:00', endTime: '23:59', breakMinutes: 30, shiftType: 'CUSTOM', residentIds: [residentId] };
    expect((await staff.post('/rota/shifts', shift)).status).toBe(403);
    expect((await oakfield.post('/rota/shifts', shift)).body.created).toBe(1);
    expect((await oakfield.post('/rota/shifts', shift)).status).toBe(409);
    expect((await staff.get(`/care/residents/${residentId}/summary`)).status).toBe(404);
    expect((await oakfield.post('/rota/publish', { careHomeId: oak, from: isoDate(0), to: isoDate(0) })).body.published).toBeGreaterThan(0);
    expect((await staff.get(`/care/residents/${residentId}/summary`)).status).toBe(200);
    expect((await staff.get('/rota/my-shifts')).body.data.length).toBeGreaterThan(0);
  });

  it('passes a handover note to the next person and records that it was read', async () => {
    const written = await staff.post('/care/handovers', { careHomeId: oak, residentId, note: 'Slept badly, offer a later breakfast.' });
    expect(written.status).toBe(201);
    expect((await oakfield.post(`/care/handovers/${written.body.id}/read`)).status).toBe(200);
    const list = await staff.get(`/care/handovers?residentId=${residentId}`);
    expect(list.body.data[0].readBy.length).toBe(1);
  });
});

describe('care approvals: change requests, monthly review and self-approval', () => {
  let testApp: TestApp;
  let oakfield: ApiClient;
  let staff: ApiClient;
  let oak: string;
  let residentId: string;
  let planId: string;

  beforeAll(async () => {
    testApp = await createTestApp();
    oakfield = await signIn(testApp.baseUrl, 'oakfieldManager');
    staff = await signIn(testApp.baseUrl, 'staff');
    oak = await homeId('OAK');
    const home = await database().careHome.findUniqueOrThrow({ where: { id: oak } });
    residentId = (await database().resident.create({ data: { organisationId: home.organisationId, careHomeId: oak, reference: `RES-APPR-${Date.now().toString().slice(-8)}`, firstName: 'Mabel', lastName: 'Monthly', status: 'ADMITTED' } })).id;
    const carer = await database().user.findFirstOrThrow({ where: { email: PEOPLE.staff } });
    await oakfield.post('/care/assignments', { userId: carer.id, residentIds: [residentId] });
    planId = (await oakfield.post('/care/plans', { residentId, domain: 'Other', title: 'Evening routine' })).body.id;
  });
  afterAll(async () => {
    await database().careHome.update({ where: { id: oak }, data: { allowCarePlanSelfApproval: false } });
    await testApp.close();
    await closeDatabase();
  });

  it('lets a manager approve their own plan only when the home allows it, with a review within a month', async () => {
    expect((await oakfield.post(`/care/plans/${planId}/approve`, {})).status).toBe(409);
    expect((await oakfield.put(`/care/settings/${oak}`, { allowCarePlanSelfApproval: true })).status).toBe(200);
    expect((await oakfield.post(`/care/plans/${planId}/approve`, { reviewDate: isoDate(60) })).status).toBe(400);
    expect((await oakfield.post(`/care/plans/${planId}/approve`, {})).status).toBe(200);
  });

  it('routes a carer change request to a manager', async () => {
    expect((await staff.patch(`/care/plans/${planId}`, { title: 'Changed by carer' })).status).toBe(403);
    const asked = await staff.post(`/care/plans/${planId}/change-requests`, { description: 'Now prefers a bath in the evening.' });
    expect(asked.status).toBe(201);
    const queue = await oakfield.get('/care/approvals?kind=CHANGE_REQUEST');
    expect(queue.body.data.some((item: { id: string }) => item.id === asked.body[0].id)).toBe(true);
    expect((await staff.post(`/care/change-requests/${asked.body[0].id}/decide`, { decision: 'ACCEPT' })).status).toBe(403);
    expect((await oakfield.post(`/care/change-requests/${asked.body[0].id}/decide`, { decision: 'ACCEPT' })).body[0].status).toBe('ACCEPTED');
  });

  it('keeps help with note wording switched off unless it is configured', async () => {
    expect((await staff.get('/care/notes/assistant')).body).toEqual({ enabled: false });
    expect((await staff.post('/care/notes/rewrite', { text: 'slept well all night' })).status).toBe(503);
  });
});
