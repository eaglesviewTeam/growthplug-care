import type { PrismaClient } from '../generated-client';

const DAY = 86_400_000;

/** Sample stock, a medicine error, appointments and care notes, so the new medication and health tabs have something to show. */
export async function seedMedicationOversightSamples(prisma: PrismaClient, organisationId: string, fallbackUserId: string): Promise<boolean> {
  let added = false;
  const carer = await prisma.user.findFirst({ where: { organisationId, email: 'joseph.mensah@careplusparadise.test' }, select: { id: true, displayName: true } });
  const recordedBy = { id: carer?.id ?? fallbackUserId, name: carer?.displayName ?? 'Demo carer' };
  const medicines = await prisma.residentMedication.findMany({ where: { organisationId, stoppedAt: null }, orderBy: { createdAt: 'asc' }, take: 6 });

  // Stock for each medicine; the first is counted as a controlled drug, checked by a second person.
  if (medicines.length && !(await prisma.medicationStock.count({ where: { organisationId } }))) {
    const witness = await prisma.user.findFirst({ where: { organisationId, email: 'nadia.cole@careplusparadise.test' }, select: { id: true, displayName: true } });
    for (const [index, medicine] of medicines.entries()) {
      const controlled = index === 0;
      const quantity = controlled ? 28 : 60 - index * 7;
      const stock = await prisma.medicationStock.create({ data: { organisationId, careHomeId: medicine.careHomeId, residentId: medicine.residentId, medicationId: medicine.id, isControlled: controlled, quantity, unit: 'tablets', reorderLevel: controlled ? 10 : 14, createdBy: recordedBy } });
      await prisma.medicationStockMovement.create({
        data: { stockId: stock.id, organisationId, careHomeId: medicine.careHomeId, residentId: medicine.residentId, medicationId: medicine.id, kind: 'RECEIVED', change: quantity, balanceAfter: quantity, reason: 'Opening count', recordedById: recordedBy.id, recordedByName: recordedBy.name, witnessId: controlled ? witness?.id ?? null : null, witnessName: controlled ? witness?.displayName ?? null : null },
      });
      added = true;
    }
  }

  const first = medicines[0];
  if (first && !(await prisma.medicationError.count({ where: { organisationId } }))) {
    await prisma.medicationError.create({
      data: { organisationId, careHomeId: first.careHomeId, residentId: first.residentId, medicationId: first.id, kind: 'WRONG_TIME', severity: 'NO_HARM', occurredAt: new Date(Date.now() - 4 * DAY), description: 'The morning dose was given about two hours late because the round started late.', actionTaken: 'Told the senior on shift. The round now starts earlier.', reportedById: recordedBy.id, reportedByName: recordedBy.name },
    });
    added = true;
  }

  if (first) {
    if (!(await prisma.residentAppointment.count({ where: { organisationId } }))) {
      await prisma.residentAppointment.createMany({
        data: [
          { organisationId, careHomeId: first.careHomeId, residentId: first.residentId, title: 'Medicine review', kind: 'GP', startsAt: new Date(Date.now() + 6 * DAY), location: 'GP surgery', withWhom: 'Dr Patel', createdBy: recordedBy },
          { organisationId, careHomeId: first.careHomeId, residentId: first.residentId, title: 'Eye test', kind: 'OPTICIAN', startsAt: new Date(Date.now() + 13 * DAY), location: 'High Street opticians', createdBy: recordedBy },
          { organisationId, careHomeId: first.careHomeId, residentId: first.residentId, title: 'Foot care', kind: 'CHIROPODY', startsAt: new Date(Date.now() - 9 * DAY), status: 'DONE', outcome: 'Nails trimmed. No concerns.', createdBy: recordedBy },
        ],
      });
      added = true;
    }
    if (!(await prisma.residentCareNote.count({ where: { organisationId } }))) {
      await prisma.residentCareNote.createMany({
        data: [
          { organisationId, careHomeId: first.careHomeId, residentId: first.residentId, category: 'MOOD', body: 'Cheerful this morning and joined the singing group after lunch.', recordedById: recordedBy.id, recordedByName: recordedBy.name, recordedAt: new Date(Date.now() - 1 * DAY) },
          { organisationId, careHomeId: first.careHomeId, residentId: first.residentId, category: 'EATING_AND_DRINKING', body: 'Ate most of the lunch and drank two cups of tea. Asked for more fruit.', recordedById: recordedBy.id, recordedByName: recordedBy.name, recordedAt: new Date(Date.now() - 2 * DAY) },
        ],
      });
      added = true;
    }
  }
  return added;
}
