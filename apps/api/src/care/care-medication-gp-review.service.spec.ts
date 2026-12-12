import { describeGpReview } from '@growthplug-care/shared-types';
import { CareMedicationGpReviewService } from './care-medication-gp-review.service';

const user = { id: 'u1', name: 'Sarah', organisationId: 'org' } as never;

function build() {
  const prisma = {
    resident: { findFirst: jest.fn().mockResolvedValue({ id: 'res', careHomeId: 'home' }) },
    medicationGpReview: { create: jest.fn().mockResolvedValue({ id: 'g1', careHomeId: 'home', note: null, createdAt: new Date('2026-12-13T10:00:00Z') }), findMany: jest.fn() },
  };
  const access = { assertHome: jest.fn() };
  const auditLog = { record: jest.fn() };
  return { service: new CareMedicationGpReviewService(prisma as never, access as never, auditLog as never), prisma, access, auditLog };
}

describe('the GP review note', () => {
  const now = new Date('2026-12-13T12:00:00Z');

  it('records who wrote it and the GP named, and audits it', async () => {
    const { service, prisma, access, auditLog } = build();
    const view = await service.record(user, 'res', { reviewedOn: '2026-12-10', gpName: ' Dr Patel ' }, now);
    expect(access.assertHome).toHaveBeenCalledWith(user, 'medication:approve', 'home');
    expect(prisma.medicationGpReview.create).toHaveBeenCalledWith({ data: expect.objectContaining({ gpName: 'Dr Patel', recordedBy: { id: 'u1', name: 'Sarah' } }) });
    expect(auditLog.record).toHaveBeenCalled();
    expect(view.gpName).toBe('Dr Patel');
  });

  it('refuses a date in the future and a blank name', async () => {
    const { service } = build();
    await expect(service.record(user, 'res', { reviewedOn: '2026-12-20', gpName: 'Dr Patel' }, now)).rejects.toThrow('future');
    await expect(service.record(user, 'res', { reviewedOn: '2026-12-10', gpName: '  ' }, now)).rejects.toThrow('name of the GP');
  });

  it('words the note as staff will read it', () => {
    expect(describeGpReview({ reviewedOn: '2026-12-10', gpName: 'Dr Patel' })).toBe('GP reviewed this list on 10 December 2026 (Dr Patel)');
  });
});
