import { BadRequestException, ForbiddenException } from '@nestjs/common';
import type { RequestUser } from '@growthplug-care/shared-types';
import { CareMedicationAdministrationService } from './care-medication-administration.service';

const NOW = new Date('2026-12-13T08:10:00Z');
const user = { id: 'carer', name: 'Carer One', organisationId: 'org', access: { organisation: [], homes: { home: ['medication:create'] }, allHomeIds: [] } } as unknown as RequestUser;
const manager = { ...user, id: 'manager', name: 'Manager', access: { organisation: [], homes: { home: ['medication:create', 'medication:approve'] }, allHomeIds: [] } } as unknown as RequestUser;

const schedule = { id: 'sch', organisationId: 'org', careHomeId: 'home', residentId: 'res', medicationId: 'med', times: ['08:00'], isAsNeeded: false, requiresWitness: false, beforeMinutes: 60, afterMinutes: 60, missedAfterMinutes: 240, startsOn: null, endsOn: null, minGapMinutes: null, maxPerDay: null, isActive: true };

function build(overrides: { clockedIn?: boolean; existing?: unknown[]; schedule?: Record<string, unknown>; witnesses?: string[] } = {}) {
  const created: Record<string, unknown>[] = [];
  const prisma = {
    medicationSchedule: { findFirst: jest.fn().mockResolvedValue({ ...schedule, ...overrides.schedule }) },
    attendanceRecord: { findFirst: jest.fn().mockResolvedValue(overrides.clockedIn === false ? null : { id: 'a' }) },
    careHome: { findMany: jest.fn().mockResolvedValue([{ id: 'home', timezone: 'Europe/London' }]) },
    organisation: { findFirst: jest.fn().mockResolvedValue({ timezone: 'Europe/London' }) },
    user: { findFirst: jest.fn().mockResolvedValue({ id: 'witness', displayName: 'Witness' }) },
    medicationAdministration: {
      findMany: jest.fn().mockResolvedValue(overrides.existing ?? []),
      findFirst: jest.fn().mockResolvedValue(null),
      create: jest.fn().mockImplementation(({ data }) => { created.push(data); return Promise.resolve({ id: 'new', recordedAt: NOW, ...data }); }),
    },
  };
  const access = { assertHome: jest.fn(), usersWithPermission: jest.fn().mockResolvedValue(overrides.witnesses ?? ['witness']) };
  const audit = { record: jest.fn() };
  const notifications = { notify: jest.fn() };
  const service = new CareMedicationAdministrationService(prisma as never, access as never, audit as never, {} as never, notifications as never);
  return { service, prisma, created, audit, notifications };
}

const given = { scheduleId: 'sch', dueAt: '2026-12-13T08:00:00.000Z', outcome: 'GIVEN' };

describe('recording a dose', () => {
  it('records a dose given on time, set by the server', async () => {
    const { service, created, audit } = build();
    const result = await service.record(user, given, NOW);
    expect(result.record.outcome).toBe('GIVEN');
    expect(created[0]).toMatchObject({ recordedById: 'carer', recordedByName: 'Carer One', isLate: false });
    expect(audit.record).toHaveBeenCalledWith(user, expect.objectContaining({ action: 'care.medication.given' }));
  });

  it('needs the carer to be clocked in', async () => {
    const { service } = build({ clockedIn: false });
    await expect(service.record(user, given, NOW)).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('refuses a time that is not on the schedule', async () => {
    const { service } = build();
    await expect(service.record(user, { ...given, dueAt: '2026-12-13T09:00:00.000Z' }, NOW)).rejects.toThrow('not a scheduled time');
  });

  it('refuses a second record for the same dose', async () => {
    const { service } = build({ existing: [{ id: 'old', correctsId: null }] });
    await expect(service.record(user, given, NOW)).rejects.toThrow('already has a record');
  });

  it('blocks a dose more than an hour early', async () => {
    const { service } = build();
    await expect(service.record(user, given, new Date('2026-12-13T06:30:00Z'))).rejects.toThrow('too early');
  });

  it('needs a note when the dose is outside its window, and marks it late', async () => {
    const { service, created } = build();
    const late = new Date('2026-12-13T10:00:00Z');
    await expect(service.record(user, given, late)).rejects.toThrow('Write a note');
    await service.record(user, { ...given, note: 'Resident was at a hospital visit' }, late);
    expect(created[0]).toMatchObject({ isLate: true });
  });

  it('needs a reason for a refusal, and a note for "something else"', async () => {
    const { service } = build();
    await expect(service.record(user, { ...given, outcome: 'REFUSED' }, NOW)).rejects.toThrow('Choose a reason');
    await expect(service.record(user, { ...given, outcome: 'REFUSED', reason: 'OTHER' }, NOW)).rejects.toThrow('Write a note');
    await expect(service.record(user, { ...given, outcome: 'REFUSED', reason: 'DOES_NOT_WANT' }, NOW)).resolves.toBeDefined();
  });

  it('only a manager can add a late entry, and it skips the clock-in check', async () => {
    const { service, created } = build({ clockedIn: false });
    const access = (service as unknown as { access: { assertHome: jest.Mock } }).access;
    access.assertHome.mockImplementation((_user: unknown, key: string) => { if (key === 'medication:approve' && _user === user) throw new ForbiddenException(); });
    await expect(service.record(user, { ...given, isLateEntry: true }, NOW)).rejects.toBeInstanceOf(ForbiddenException);
    await service.record(manager, { ...given, isLateEntry: true }, NOW);
    expect(created[0]).toMatchObject({ isLateEntry: true, recordedById: 'manager' });
  });
});

describe('telling the seniors', () => {
  it('raises a refusal without naming the resident', async () => {
    const { service, notifications } = build();
    await service.record(user, { ...given, outcome: 'REFUSED', reason: 'DOES_NOT_WANT' }, NOW);
    expect(notifications.notify).toHaveBeenCalledWith('org', ['witness'], expect.objectContaining({ title: 'A dose was refused', body: '' }));
  });
  it('says nothing for a dose given on time', async () => {
    const { service, notifications } = build();
    await service.record(user, given, NOW);
    expect(notifications.notify).not.toHaveBeenCalled();
  });
  it('raises a late dose', async () => {
    const { service, notifications } = build();
    await service.record(user, { ...given, note: 'Late back from an appointment' }, new Date('2026-12-13T10:00:00Z'));
    expect(notifications.notify).toHaveBeenCalledWith('org', ['witness'], expect.objectContaining({ title: 'A dose was late' }));
  });
  it('raises a second notice at three refusals in a row', async () => {
    const { service, prisma, notifications } = build();
    prisma.medicationAdministration.findMany.mockResolvedValueOnce([]).mockResolvedValueOnce([{ outcome: 'REFUSED' }, { outcome: 'REFUSED' }, { outcome: 'REFUSED' }]);
    await service.record(user, { ...given, outcome: 'REFUSED', reason: 'DOES_NOT_WANT' }, NOW);
    expect(notifications.notify).toHaveBeenCalledTimes(2);
  });
});

describe('a second-person check', () => {
  const witnessed = { schedule: { requiresWitness: true } };
  it('is needed when the medicine asks for it', async () => {
    const { service } = build(witnessed);
    await expect(service.record(user, given, NOW)).rejects.toThrow('second person');
  });
  it('cannot be the person giving the dose', async () => {
    const { service } = build(witnessed);
    await expect(service.record(user, { ...given, witnessUserId: 'carer' }, NOW)).rejects.toThrow('someone else');
  });
  it('must be allowed to check doses', async () => {
    const { service } = build({ ...witnessed, witnesses: [] });
    await expect(service.record(user, { ...given, witnessUserId: 'witness' }, NOW)).rejects.toThrow('not allowed');
  });
  it('is stored with the dose', async () => {
    const { service, created } = build(witnessed);
    await service.record(user, { ...given, witnessUserId: 'witness' }, NOW);
    expect(created[0]).toMatchObject({ witnessId: 'witness', witnessName: 'Witness' });
  });
});

describe('as-needed doses', () => {
  const asNeeded = { schedule: { isAsNeeded: true, times: [], minGapMinutes: 240, maxPerDay: 3 } };
  const dose = { scheduleId: 'sch', outcome: 'GIVEN' };
  it('needs a reason for giving it', async () => {
    const { service } = build(asNeeded);
    await expect(service.record(user, dose, NOW)).rejects.toThrow('Write why');
  });
  it('warns when the last dose was too recent, and lets the carer go on with a note', async () => {
    const { service, prisma } = build(asNeeded);
    prisma.medicationAdministration.findMany.mockResolvedValueOnce([{ id: 'g1', recordedAt: new Date('2026-12-13T07:00:00Z') }]).mockResolvedValueOnce([]);
    await expect(service.record(user, { ...dose, note: 'Pain' }, NOW)).rejects.toThrow('minimum gap');
    prisma.medicationAdministration.findMany.mockResolvedValueOnce([{ id: 'g1', recordedAt: new Date('2026-12-13T07:00:00Z') }]).mockResolvedValueOnce([]);
    const result = await service.record(user, { ...dose, note: 'Severe pain, nurse agreed', acknowledgeWarnings: true }, NOW);
    expect(result.warnings).toHaveLength(1);
  });
});

describe('the record cannot be changed', () => {
  it('has no way to update or delete an entry', () => {
    const { service, prisma } = build();
    expect(Object.keys(prisma.medicationAdministration)).not.toEqual(expect.arrayContaining(['update', 'delete']));
    expect(typeof (service as unknown as Record<string, unknown>)['update']).toBe('undefined');
    expect(typeof (service as unknown as Record<string, unknown>)['delete']).toBe('undefined');
  });

  it('corrects with a new entry that points at the old one, and needs a reason', async () => {
    const { service, prisma, created } = build();
    const original = { id: 'old', organisationId: 'org', careHomeId: 'home', residentId: 'res', medicationId: 'med', scheduleId: 'sch', dueAt: new Date('2026-12-13T08:00:00Z'), isLate: false };
    prisma.medicationAdministration.findFirst.mockResolvedValueOnce(original);
    await expect(service.correct(manager, 'old', { scheduleId: 'sch', outcome: 'REFUSED', reason: 'DOES_NOT_WANT', correctionReason: '  ' })).rejects.toBeInstanceOf(BadRequestException);
    prisma.medicationAdministration.findFirst.mockResolvedValueOnce(original).mockResolvedValueOnce(null);
    await service.correct(manager, 'old', { scheduleId: 'sch', outcome: 'REFUSED', reason: 'DOES_NOT_WANT', correctionReason: 'Entered on the wrong resident' });
    expect(created[0]).toMatchObject({ correctsId: 'old', correctionReason: 'Entered on the wrong resident', recordedById: 'manager' });
  });

  it('refuses to correct an entry that was already corrected', async () => {
    const { service, prisma } = build();
    prisma.medicationAdministration.findFirst.mockResolvedValueOnce({ id: 'old', organisationId: 'org', careHomeId: 'home' }).mockResolvedValueOnce({ id: 'newer' });
    await expect(service.correct(manager, 'old', { scheduleId: 'sch', outcome: 'GIVEN', correctionReason: 'x' })).rejects.toThrow('already been corrected');
  });
});
