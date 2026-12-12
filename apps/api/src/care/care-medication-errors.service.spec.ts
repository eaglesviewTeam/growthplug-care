import { CareMedicationErrorsService } from './care-medication-errors.service';

const user = { id: 'u1', name: 'Joseph', organisationId: 'org' } as never;
const now = new Date('2026-12-14T12:00:00Z');

function build(errorRow: Record<string, unknown> | null = null) {
  const created = { id: 'e1', organisationId: 'org', careHomeId: 'home', residentId: 'res', medicationId: null, kind: 'WRONG_DOSE', severity: 'LOW', occurredAt: now, description: 'x', actionTaken: null, status: 'OPEN', reportedById: 'u1', reportedByName: 'Joseph', reviewedByName: null, reviewNote: null, reviewedAt: null };
  const prisma = {
    resident: { count: jest.fn().mockResolvedValue(1), findMany: jest.fn().mockResolvedValue([{ id: 'res', firstName: 'Ada', lastName: 'Lovelace', careHomeId: 'home' }]) },
    residentMedication: { findMany: jest.fn().mockResolvedValue([]) },
    medicationGpReview: { findMany: jest.fn().mockResolvedValue([]) },
    medicationError: { create: jest.fn().mockResolvedValue(created), findFirst: jest.fn().mockResolvedValue(errorRow), update: jest.fn().mockResolvedValue({ ...created, status: 'REVIEWED' }) },
  };
  const access = { assertHome: jest.fn(), usersWithPermission: jest.fn().mockResolvedValue(['senior', 'u1']), homeFilter: jest.fn().mockReturnValue({}) };
  const notifications = { notify: jest.fn() };
  return { service: new CareMedicationErrorsService(prisma as never, access as never, { record: jest.fn() } as never, notifications as never), prisma, notifications };
}

describe('medicine errors', () => {
  const dto = { careHomeId: 'home', residentId: 'res', kind: 'WRONG_DOSE', severity: 'LOW', occurredAt: '2026-12-14T10:00:00Z', description: 'Gave 20 mg instead of 10 mg' };

  it('tells the seniors without naming the resident, and not the person who reported it', async () => {
    const { service, notifications } = build();
    await service.report(user, dto, now);
    expect(notifications.notify).toHaveBeenCalledWith('org', ['senior'], expect.objectContaining({ title: 'A medicine error has been reported', body: expect.not.stringContaining('Ada') }));
  });

  it('refuses a time in the future', async () => {
    const { service } = build();
    await expect(service.report(user, { ...dto, occurredAt: '2026-12-20T10:00:00Z' }, now)).rejects.toThrow('future');
  });

  it('does not let the reporter review their own report', async () => {
    const { service } = build({ id: 'e1', careHomeId: 'home', status: 'OPEN', reportedById: 'u1' });
    await expect(service.review(user, 'e1', { reviewNote: 'ok' }, now)).rejects.toThrow('Someone else');
  });

  it('shows a resident with no GP review as due', async () => {
    const { service, prisma } = build();
    prisma.residentMedication.findMany.mockResolvedValue([{ residentId: 'res', careHomeId: 'home' }]);
    const rows = await service.gpReviewOverview(user, undefined, now);
    expect(rows).toEqual([expect.objectContaining({ residentId: 'res', isDue: true, lastReviewedOn: null })]);
  });

  it('shows a review from last month as not due and one from two years ago as due', async () => {
    const { service, prisma } = build();
    prisma.residentMedication.findMany.mockResolvedValue([{ residentId: 'res', careHomeId: 'home' }]);
    prisma.medicationGpReview.findMany.mockResolvedValue([{ residentId: 'res', reviewedOn: new Date('2026-11-10'), gpName: 'Dr Patel' }]);
    expect((await service.gpReviewOverview(user, undefined, now))[0].isDue).toBe(false);
    prisma.medicationGpReview.findMany.mockResolvedValue([{ residentId: 'res', reviewedOn: new Date('2024-11-10'), gpName: 'Dr Patel' }]);
    expect((await service.gpReviewOverview(user, undefined, now))[0].isDue).toBe(true);
  });
});
