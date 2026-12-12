import { CareDailyRecordsService } from './care-daily-records.service';

function build(logs: unknown[], doses: unknown[]) {
  const prisma = { careActivityLog: { findMany: jest.fn().mockResolvedValue(logs) }, medicationAdministration: { findMany: jest.fn().mockResolvedValue(doses) } };
  const access = { homeFilter: jest.fn().mockReturnValue({}) };
  return new CareDailyRecordsService(prisma as never, access as never);
}
const user = { id: 'u', organisationId: 'org' } as never;
const at = (time: string) => new Date(`2026-12-13T${time}:00Z`);

describe('daily records by staff', () => {
  it('counts each person\'s activities by outcome, the residents they saw and the doses they gave', async () => {
    const service = build(
      [
        { recordedById: 'a', recordedByName: 'Ann', residentId: 'r1', outcome: 'DONE', recordedAt: at('08:00') },
        { recordedById: 'a', recordedByName: 'Ann', residentId: 'r1', outcome: 'REFUSED', recordedAt: at('09:00') },
        { recordedById: 'a', recordedByName: 'Ann', residentId: 'r2', outcome: 'NOT_DONE', recordedAt: at('10:00') },
      ],
      [{ recordedById: 'a', recordedByName: 'Ann', recordedAt: at('07:30') }, { recordedById: 'b', recordedByName: 'Ben', recordedAt: at('12:00') }],
    );
    const rows = await service.forDay(user, { date: '2026-12-13' });
    expect(rows).toEqual([
      expect.objectContaining({ staffName: 'Ann', activitiesDone: 1, activitiesRefused: 1, activitiesNotDone: 1, residents: 2, dosesRecorded: 1, firstRecordedAt: at('07:30').toISOString(), lastRecordedAt: at('10:00').toISOString() }),
      expect.objectContaining({ staffName: 'Ben', dosesRecorded: 1, residents: 0 }),
    ]);
  });

  it('returns nothing when nobody recorded anything', async () => {
    expect(await build([], []).forDay(user, { date: '2026-12-13' })).toEqual([]);
  });
});
