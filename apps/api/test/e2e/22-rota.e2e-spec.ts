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
    // The demo data sets its own minimum staffing; this test configures it itself.
    await database().staffingRequirement.deleteMany({ where: { careHomeId: oak } });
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

describe('attendance: clocking, breaks and corrections', () => {
  let testApp: TestApp;
  let manager: ApiClient;
  let staff: ApiClient;
  let shiftId: string;
  let oak: string;

  beforeAll(async () => {
    testApp = await createTestApp();
    manager = await signIn(testApp.baseUrl, 'oakfieldManager');
    staff = await signIn(testApp.baseUrl, 'staff');
    oak = await homeId('OAK');
    const carer = await database().user.findFirstOrThrow({ where: { email: PEOPLE.staff } });
    // A published shift that is running now, whatever the time of day the tests run.
    const now = Date.now();
    await database().rotaShift.deleteMany({ where: { userId: carer.id, startAt: { gte: new Date(now - 2 * 86_400_000), lte: new Date(now + 86_400_000) } } });
    shiftId = (await database().rotaShift.create({ data: { organisationId: carer.organisationId, careHomeId: oak, userId: carer.id, shiftDate: new Date(isoDate(0)), startTime: '00:00', endTime: '23:59', startAt: new Date(now - 3_600_000), endAt: new Date(now + 6 * 3_600_000), breakMinutes: 30, shiftType: 'DAY', status: 'PUBLISHED', createdById: carer.id } })).id;
  });
  afterAll(async () => {
    // Leave the demo carer free: other files put them on shift today.
    await database().attendanceCorrection.deleteMany({ where: { shiftId } });
    await database().attendanceRecord.deleteMany({ where: { shiftId } });
    await database().rotaShift.deleteMany({ where: { id: shiftId } });
    await testApp.close();
    await closeDatabase();
  });

  it('clocks in, takes a break and clocks out once each', async () => {
    expect((await staff.get('/attendance/me')).body.current.shift.id).toBe(shiftId);
    expect((await staff.post(`/attendance/shifts/${shiftId}/clock-out`, { method: 'WEB' })).status).toBe(409);
    expect((await staff.post(`/attendance/shifts/${shiftId}/clock-in`, { method: 'MOBILE' })).body.status).toBe('LATE');
    expect((await staff.post(`/attendance/shifts/${shiftId}/clock-in`, { method: 'MOBILE' })).status).toBe(409);
    expect((await staff.post(`/attendance/shifts/${shiftId}/break/start`)).body.status).toBe('ON_BREAK');
    expect((await staff.post(`/attendance/shifts/${shiftId}/break/end`)).body.status).toBe('LATE');
    expect((await staff.post(`/attendance/shifts/${shiftId}/clock-out`, { method: 'MOBILE' })).body.status).toBe('EARLY_DEPARTURE');
    expect((await manager.post(`/rota/shifts/${shiftId}/cancel`)).status).toBe(409);
  });

  it('changes recorded times only when someone else approves the correction', async () => {
    const times = { clockInAt: new Date(Date.now() - 3_600_000).toISOString(), clockOutAt: new Date(Date.now() - 600_000).toISOString(), breakMinutes: 10, reason: 'Forgot to clock in on arrival' };
    const asked = await staff.post(`/attendance/shifts/${shiftId}/corrections`, times);
    expect(asked.status).toBe(201);
    expect((await staff.post(`/attendance/corrections/${asked.body.id}/decide`, { decision: 'APPROVE' })).status).toBe(403);
    expect((await manager.post(`/attendance/corrections/${asked.body.id}/decide`, { decision: 'APPROVE' })).body.status).toBe('APPROVED');
    const row = (await manager.get(`/attendance/register?careHomeId=${oak}&date=${isoDate(0)}`)).body.data.find((entry: { shift: { id: string } }) => entry.shift.id === shiftId);
    expect(row.clockInMethod).toBe('MANUAL');
    expect(row.workedMinutes).toBe(40);
    expect((await staff.get(`/attendance/register?careHomeId=${oak}&date=${isoDate(0)}`)).status).toBe(403);
  });
});

describe('timesheets: review, verification, overtime, approval and payroll', () => {
  let testApp: TestApp;
  let manager: ApiClient;
  let staff: ApiClient;
  let shiftId: string;
  let sheetId: string;
  let oak: string;
  const day = isoDate(-40);

  beforeAll(async () => {
    testApp = await createTestApp();
    manager = await signIn(testApp.baseUrl, 'oakfieldManager');
    staff = await signIn(testApp.baseUrl, 'staff');
    oak = await homeId('OAK');
    const carer = await database().user.findFirstOrThrow({ where: { email: PEOPLE.staff } });
    const at = (time: string) => new Date(`${day}T${time}:00Z`);
    shiftId = (await database().rotaShift.create({ data: { organisationId: carer.organisationId, careHomeId: oak, userId: carer.id, shiftDate: new Date(day), startTime: '07:00', endTime: '15:00', startAt: at('07:00'), endAt: at('15:00'), breakMinutes: 30, shiftType: 'EARLY', status: 'PUBLISHED', createdById: carer.id } })).id;
    await database().attendanceRecord.create({ data: { organisationId: carer.organisationId, careHomeId: oak, shiftId, userId: carer.id, recordedById: carer.id, clockInAt: at('07:00'), clockOutAt: at('16:00'), breaks: { create: { startAt: at('11:00'), endAt: at('11:30') } } } });
  });
  afterAll(async () => {
    await database().timesheet.deleteMany({ where: { shiftId } });
    await database().attendanceRecord.deleteMany({ where: { shiftId } });
    await database().rotaShift.deleteMany({ where: { id: shiftId } });
    await testApp.close();
    await closeDatabase();
  });

  it('is generated from the rota and attendance, and needs the difference explained', async () => {
    expect((await manager.post('/timesheets/generate', { careHomeId: oak, from: day, to: day })).body.updated).toBe(1);
    const sheet = (await staff.get(`/timesheets/mine?from=${day}&to=${day}`)).body.data[0];
    sheetId = sheet.id;
    expect(sheet).toMatchObject({ scheduledMinutes: 450, actualMinutes: 510, extraMinutes: 60, payableMinutes: 450, overtimeStatus: 'PENDING', status: 'OPEN' });
    expect((await staff.post(`/timesheets/${sheetId}/submit`, {})).status).toBe(400);
    expect((await staff.post(`/timesheets/${sheetId}/submit`, { note: 'Stayed for a late admission' })).body.status).toBe('SUBMITTED');
    expect((await staff.post('/timesheets/decide', { ids: [sheetId], action: 'APPROVE' })).status).toBe(403);
  });

  it('is verified, has overtime decided, is approved, locked and exported once', async () => {
    expect((await manager.post('/timesheets/decide', { ids: [sheetId], action: 'APPROVE' })).status).toBe(409);
    expect((await manager.post('/timesheets/decide', { ids: [sheetId], action: 'VERIFY' })).body.done).toBe(1);
    expect((await manager.post('/timesheets/decide', { ids: [sheetId], action: 'APPROVE' })).status).toBe(409);
    const category = (await manager.post(`/timesheets/homes/${oak}/overtime-categories`, { name: `Weekday ${Date.now().toString().slice(-5)}`, multiplier: 1.5 })).body[0];
    expect((await manager.post(`/timesheets/${sheetId}/overtime`, { decision: 'APPROVE', categoryId: category.id })).body.payableMinutes).toBe(510);
    expect((await manager.post('/timesheets/decide', { ids: [sheetId], action: 'APPROVE' })).body.done).toBe(1);
    expect((await manager.post(`/timesheets/${sheetId}/overtime`, { decision: 'REJECT' })).status).toBe(409);
    const correction = await staff.post(`/attendance/shifts/${shiftId}/corrections`, { clockInAt: `${day}T07:00:00Z`, clockOutAt: `${day}T17:00:00Z`, breakMinutes: 30, reason: 'Left later than recorded' });
    expect((await manager.post(`/attendance/corrections/${correction.body.id}/decide`, { decision: 'APPROVE' })).status).toBe(409);
    const exported = await manager.post('/timesheets/export', { careHomeId: oak, from: day, to: day });
    expect(exported.body.content).toContain('Payable hours');
    expect(exported.body.timesheets).toBe(1);
    expect((await manager.post('/timesheets/export', { careHomeId: oak, from: day, to: day })).status).toBe(409);
    expect((await manager.post(`/timesheets/${sheetId}/reopen`, { reason: 'Hours were wrong' })).body.status).toBe('OPEN');
    await database().attendanceCorrection.deleteMany({ where: { shiftId } });
  });
});

describe('rota overview and reports', () => {
  let testApp: TestApp;
  let manager: ApiClient;
  let staff: ApiClient;
  let oak: string;

  beforeAll(async () => {
    testApp = await createTestApp();
    manager = await signIn(testApp.baseUrl, 'oakfieldManager');
    staff = await signIn(testApp.baseUrl, 'staff');
    oak = await homeId('OAK');
  });
  afterAll(async () => {
    await testApp.close();
    await closeDatabase();
  });

  it('gives managers the figures and every workforce report', async () => {
    const range = `careHomeId=${oak}&from=${isoDate(-7)}&to=${isoDate(7)}`;
    expect((await manager.get(`/rota/overview?${range}`)).body.employees).toBeGreaterThan(0);
    expect((await staff.get(`/rota/overview?${range}`)).status).toBe(403);
    for (const key of ['staff-rota', 'unfilled-shifts', 'staffing-coverage', 'absence', 'attendance-register', 'scheduled-actual-hours', 'overtime', 'approved-timesheets', 'workforce-cost']) {
      const report = await manager.get(`/reports/${key}?careHomeId=${oak}`);
      expect([key, report.status]).toEqual([key, 200]);
      expect([key, (await staff.get(`/reports/${key}`)).status]).toEqual([key, 403]);
    }
  });
});
