import { WorkforceWellbeingService } from './workforce-wellbeing.service';

const now = new Date('2026-12-13T12:00:00Z');
const d = (value: string) => new Date(`${value}T00:00:00Z`);

function build(absences: unknown[], checkIns: unknown[]) {
  const prisma = {
    user: { findMany: jest.fn().mockResolvedValue([{ id: 'a', displayName: 'Ann', jobTitle: 'Carer' }, { id: 'b', displayName: 'Ben', jobTitle: null }]) },
    staffAbsence: { findMany: jest.fn().mockResolvedValue(absences) },
    staffFormResponse: { findMany: jest.fn().mockResolvedValue(checkIns) },
  };
  const people = { visibleTo: jest.fn().mockResolvedValue({}), membershipFilter: jest.fn().mockResolvedValue({}) };
  return new WorkforceWellbeingService(prisma as never, people as never);
}
const user = { id: 'u', organisationId: 'org' } as never;

describe('absence and wellbeing', () => {
  it('counts sickness episodes and days, and flags three or more in a year', async () => {
    const service = build(
      [
        { userId: 'a', type: 'SICKNESS', startsOn: d('2026-03-01'), endsOn: d('2026-03-02') },
        { userId: 'a', type: 'SICKNESS', startsOn: d('2026-06-10'), endsOn: d('2026-06-10') },
        { userId: 'a', type: 'SICKNESS', startsOn: d('2026-10-05'), endsOn: d('2026-10-07') },
        { userId: 'b', type: 'ANNUAL_LEAVE', startsOn: d('2026-08-01'), endsOn: d('2026-08-05') },
      ],
      [{ staffUserId: 'a', submittedAt: d('2026-12-01') }],
    );
    const rows = await service.list(user, undefined, now);
    const ann = rows.find((row) => row.userId === 'a');
    expect(ann).toEqual(expect.objectContaining({ sicknessEpisodes: 3, absenceDays: 6, needsAttention: true, lastAbsenceEndedOn: '2026-10-07' }));
    expect(rows.find((row) => row.userId === 'b')).toEqual(expect.objectContaining({ sicknessEpisodes: 0, absenceDays: 5, needsAttention: false, lastCheckInAt: null }));
    expect(rows[0].userId).toBe('a');
  });

  it('flags a person whose last wellbeing check-in is old', async () => {
    const rows = await build([], [{ staffUserId: 'b', submittedAt: d('2026-05-01') }]).list(user, undefined, now);
    expect(rows.find((row) => row.userId === 'b')?.needsAttention).toBe(true);
  });
});
