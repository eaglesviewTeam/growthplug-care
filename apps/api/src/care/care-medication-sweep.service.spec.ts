import { CareMedicationSweepService } from './care-medication-sweep.service';

const schedule = { id: 'sch', organisationId: 'org', careHomeId: 'home', residentId: 'res', times: ['08:00'], missedAfterMinutes: 240, startsOn: null, endsOn: null };

function build(handled: { record?: boolean; alert?: boolean } = {}) {
  const prisma = {
    medicationSchedule: { findMany: jest.fn().mockResolvedValue([schedule]) },
    careHome: { findMany: jest.fn().mockResolvedValue([{ id: 'home', timezone: 'Europe/London' }]) },
    organisation: { findMany: jest.fn().mockResolvedValue([{ id: 'org', timezone: 'Europe/London' }]) },
    medicationAdministration: { findFirst: jest.fn().mockResolvedValue(handled.record ? { id: 'r' } : null) },
    medicationMissedAlert: { findFirst: jest.fn().mockResolvedValue(handled.alert ? { id: 'a' } : null), create: jest.fn() },
  };
  const access = { usersWithPermission: jest.fn().mockResolvedValue(['senior']) };
  const notifications = { notify: jest.fn() };
  return { service: new CareMedicationSweepService(prisma as never, access as never, notifications as never), prisma, notifications };
}

describe('the missed-dose sweep', () => {
  const afterCutOff = new Date('2026-12-13T12:30:00Z');

  it('raises a dose with no record once the cut-off has passed, without naming the resident', async () => {
    const { service, prisma, notifications } = build();
    expect(await service.sweep(afterCutOff)).toBe(2);
    expect(prisma.medicationMissedAlert.create).toHaveBeenCalledTimes(2);
    expect(notifications.notify).toHaveBeenCalledWith('org', ['senior'], expect.objectContaining({ title: 'A dose has been missed', body: expect.not.stringContaining('Resident') }));
  });

  it('waits for the cut-off', async () => {
    const { service } = build();
    expect(await service.sweep(new Date('2026-12-13T11:00:00Z'))).toBe(1);
  });

  it('leaves a dose that has a record', async () => {
    const { service } = build({ record: true });
    expect(await service.sweep(afterCutOff)).toBe(0);
  });

  it('raises each dose only once', async () => {
    const { service } = build({ alert: true });
    expect(await service.sweep(afterCutOff)).toBe(0);
  });
});
