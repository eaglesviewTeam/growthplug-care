import type { PrismaClient } from '../generated-client';

const DAY = 86_400_000;
const MINUTE = 60_000;
const DAYS_OF_HISTORY = 3;

/** Past doses and a GP review, so the medication chart and the GP card have something to show. Times are taken as UK time in winter. */
export async function seedMedicationSamples(prisma: PrismaClient, organisationId: string, fallbackUserId: string): Promise<boolean> {
  let added = false;
  const carer = await prisma.user.findFirst({ where: { organisationId, email: 'joseph.mensah@careplusparadise.test' }, select: { id: true, displayName: true } });
  const recordedBy = { id: carer?.id ?? fallbackUserId, name: carer?.displayName ?? 'Demo carer' };
  const schedules = await prisma.medicationSchedule.findMany({ where: { organisationId, isActive: true } });

  if (!(await prisma.medicationAdministration.count({ where: { organisationId } }))) {
    const today = new Date();
    const records = [];
    for (const schedule of schedules.filter((row) => !row.isAsNeeded)) {
      for (let back = DAYS_OF_HISTORY; back >= 1; back -= 1) {
        const day = new Date(today.getTime() - back * DAY).toISOString().slice(0, 10);
        for (const time of schedule.times) {
          const dueAt = new Date(`${day}T${time}:00Z`);
          // One refusal, on the most recent day of the first medicine, so the chart shows more than ticks.
          const refused = schedule === schedules.find((row) => !row.isAsNeeded) && back === 1 && time === schedule.times[0];
          records.push({
            organisationId, careHomeId: schedule.careHomeId, residentId: schedule.residentId, medicationId: schedule.medicationId, scheduleId: schedule.id, dueAt,
            outcome: refused ? 'REFUSED' : 'GIVEN', reason: refused ? 'DOES_NOT_WANT' : null, note: refused ? 'Said they did not want it this morning. Offered again later.' : null,
            recordedAt: new Date(dueAt.getTime() + 5 * MINUTE), recordedById: recordedBy.id, recordedByName: recordedBy.name,
          });
        }
      }
    }
    const asNeeded = schedules.find((row) => row.isAsNeeded);
    if (asNeeded) {
      const at = new Date(today.getTime() - 2 * DAY);
      records.push({
        organisationId, careHomeId: asNeeded.careHomeId, residentId: asNeeded.residentId, medicationId: asNeeded.medicationId, scheduleId: asNeeded.id, dueAt: null,
        outcome: 'GIVEN', reason: null, note: 'Complained of a headache.', doseGiven: 'One dose', effect: 'Settled within the hour.',
        recordedAt: at, recordedById: recordedBy.id, recordedByName: recordedBy.name,
      });
    }
    if (records.length) {
      await prisma.medicationAdministration.createMany({ data: records });
      added = true;
    }
  }

  if (!(await prisma.medicationGpReview.count({ where: { organisationId } }))) {
    const residentIds = [...new Set(schedules.map((row) => row.residentId))].slice(0, 2);
    const residents = await prisma.resident.findMany({ where: { id: { in: residentIds } }, select: { id: true, careHomeId: true, gpName: true } });
    const reviews = residents.map((resident) => ({
      organisationId, careHomeId: resident.careHomeId, residentId: resident.id, reviewedOn: new Date(Date.now() - 14 * DAY), gpName: resident.gpName ?? 'Dr Patel',
      note: 'No changes to the list.', recordedBy,
    }));
    if (reviews.length) {
      await prisma.medicationGpReview.createMany({ data: reviews });
      added = true;
    }
  }
  return added;
}
