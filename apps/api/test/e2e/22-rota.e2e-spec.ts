import { ApiClient } from './support/api-client';
import { PEOPLE, closeDatabase, database, homeId, isoDate, signIn } from './support/fixtures';
import { createTestApp, type TestApp } from './support/test-app';

describe('rota: staffing, absence and requests', () => {
  let testApp: TestApp;
  let manager: ApiClient;
  let staff: ApiClient;
  let oak: string;
  let carerId: string;

  beforeAll(async () => {
    testApp = await createTestApp();
    manager = await signIn(testApp.baseUrl, 'oakfieldManager');
    staff = await signIn(testApp.baseUrl, 'staff');
    oak = await homeId('OAK');
    carerId = (await database().user.findFirstOrThrow({ where: { email: PEOPLE.staff } })).id;
  });
  afterAll(async () => {
    await testApp.close();
    await closeDatabase();
  });

  const shift = (day: number, extra: object = {}) => ({ careHomeId: oak, date: isoDate(day), shiftType: 'LATE', startTime: '14:00', endTime: '22:00', breakMinutes: 30, ...extra });
  const range = (from: number, to: number) => `careHomeId=${oak}&from=${isoDate(from)}&to=${isoDate(to)}`;

  it('lets only configurers set templates and minimum staffing, and flags a shortfall', async () => {
    expect((await staff.post(`/rota/homes/${oak}/templates/standard`)).status).toBe(403);
    expect((await manager.post(`/rota/homes/${oak}/templates/standard`)).body).toHaveLength(4);
    expect((await manager.post(`/rota/homes/${oak}/requirements`, { shiftType: 'LATE', minimumStaff: 2, requiredSkills: ['Unheard of skill'] })).status).toBe(201);
    await manager.post('/rota/shifts', shift(20));
    const flags = (await manager.get(`/rota/flags?${range(20, 20)}`)).body as { kind: string }[];
    expect(flags.map((flag) => flag.kind)).toEqual(expect.arrayContaining(['UNFILLED', 'UNDERSTAFFED', 'MISSING_SKILL']));
    expect((await staff.get(`/rota/flags?${range(20, 20)}`)).status).toBe(403);
  });

  it('will not rota someone without a required skill', async () => {
    const response = await manager.post('/rota/shifts', shift(21, { userIds: [carerId], requiredSkills: ['Unheard of skill'] }));
    expect(response.status).toBe(409);
    expect(response.body.message).toContain('no current record');
  });

  it('flags shifts during a reported sickness, offers cover and blocks new shifts', async () => {
    expect((await manager.post('/rota/shifts', shift(25, { userIds: [carerId] }))).body.created).toBe(1);
    const reported = await staff.post('/rota/absences', { careHomeId: oak, type: 'SICKNESS', startsOn: isoDate(25), endsOn: isoDate(26) });
    expect(reported.body.affectedShifts).toBe(1);
    expect((await staff.post(`/rota/absences/${reported.body.id}/decide`, { decision: 'APPROVE' })).status).toBe(403);
    const flags = (await manager.get(`/rota/flags?${range(25, 25)}`)).body as { kind: string; shiftId: string }[];
    const flagged = flags.find((flag) => flag.kind === 'ON_LEAVE') as { shiftId: string };
    const cover = (await manager.get(`/rota/shifts/${flagged.shiftId}/cover`)).body as { userId: string }[];
    expect(cover.some((candidate) => candidate.userId === carerId)).toBe(false);
    expect((await manager.post('/rota/shifts', shift(26, { userIds: [carerId] }))).status).toBe(409);
    expect((await manager.post(`/rota/absences/${reported.body.id}/decide`, { decision: 'APPROVE' })).body.status).toBe('APPROVED');
  });

  it('changes a published rota only when a manager approves the request', async () => {
    await manager.post('/rota/shifts', shift(30, { userIds: [carerId] }));
    await manager.post('/rota/publish', { careHomeId: oak, from: isoDate(30), to: isoDate(30) });
    const mine = (await database().rotaShift.findFirstOrThrow({ where: { userId: carerId, shiftDate: new Date(isoDate(30)), status: 'PUBLISHED' } })).id;
    const asked = await staff.post(`/rota/shifts/${mine}/requests`, { kind: 'SWAP', note: 'Family event' });
    expect(asked.status).toBe(201);
    expect((await database().rotaShift.findUniqueOrThrow({ where: { id: mine } })).userId).toBe(carerId);
    expect((await staff.post(`/rota/requests/${asked.body.id}/decide`, { decision: 'APPROVE' })).status).toBe(403);
    expect((await manager.post(`/rota/requests/${asked.body.id}/decide`, { decision: 'APPROVE' })).body.status).toBe('APPROVED');
    expect((await database().rotaShift.findUniqueOrThrow({ where: { id: mine } })).userId).toBeNull();
    expect((await staff.get('/rota/open-shifts')).body.some((open: { id: string }) => open.id === mine)).toBe(true);
    expect((await staff.put('/rota/availability', { careHomeId: oak, date: isoDate(31), isAvailable: true })).status).toBe(200);
    expect((await manager.get(`/rota/availability?${range(31, 31)}`)).body).toHaveLength(1);
  });
});
