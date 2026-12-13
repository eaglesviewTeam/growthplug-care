import type { PrismaClient } from '../generated-client';
import { seedNewHomes } from './new-homes.seed';
import { STAFF_FORM_KEY, STAFF_WELLBEING_FORM } from './people-restructure.seed';

const DAY = 86_400_000;

/** Portraits for staff, from a public set of sample photos, so the staff lists and headers show real faces. */
const FEMALE_NAMES = new Set(['sarah', 'nadia', 'grace', 'emma', 'priya', 'fatima', 'amara', 'chloe', 'hannah', 'sophie', 'laura', 'kate', 'rebecca', 'olivia', 'zainab', 'ruth', 'mary', 'margaret', 'joy', 'ngozi', 'blessing', 'anna', 'lucy', 'jessica', 'rachel', 'aisha', 'maria', 'sandra', 'helen', 'claire']);
const portraitFor = (firstName: string, index: number) => {
  const female = FEMALE_NAMES.has(firstName.toLowerCase());
  return `https://randomuser.me/api/portraits/${female ? 'women' : 'men'}/${(index * 7 + 11) % 90}.jpg`;
};

const FEELINGS = ['Very well', 'Well', 'Well', 'Coping', 'Well', 'Coping', 'Very well', 'Struggling'];

/**
 * Fills the places that would otherwise be empty: staff photos, wellbeing check-ins, each home's rota settings, and
 * appointments and care notes for more than one resident. It only adds what is missing, so it can be run again.
 */
export async function seedDemoCompleteness(prisma: PrismaClient, organisationId: string): Promise<boolean> {
  let added = false;

  // Staff photos.
  const withoutPhoto = await prisma.user.findMany({ where: { organisationId, deletedAt: null, profileImageUrl: null }, select: { id: true, firstName: true }, orderBy: { email: 'asc' } });
  for (const [index, person] of withoutPhoto.entries()) {
    await prisma.user.update({ where: { id: person.id }, data: { profileImageUrl: portraitFor(person.firstName, index) } });
    added = true;
  }

  // Wellbeing check-ins, so Absence and wellbeing and the staff forms have answers to show.
  if (!(await prisma.staffFormResponse.count({ where: { organisationId } }))) {
    const staff = await prisma.user.findMany({ where: { organisationId, deletedAt: null, accountStatus: 'ACTIVE', assignments: { some: { deletedAt: null, careHomeId: { not: null } } } }, include: { assignments: { where: { deletedAt: null, careHomeId: { not: null } }, take: 1 } }, orderBy: { email: 'asc' }, take: 12 });
    const form = await prisma.careForm.findFirst({ where: { organisationId, careHomeId: null, key: STAFF_FORM_KEY }, select: { name: true, version: true } });
    const rows = staff.map((person, index) => {
      const feeling = FEELINGS[index % FEELINGS.length] as string;
      return {
        organisationId, careHomeId: person.assignments[0]?.careHomeId ?? null, staffUserId: person.id, formKey: STAFF_FORM_KEY, formName: form?.name ?? 'Staff wellbeing check-in', formVersion: form?.version ?? 1,
        definition: STAFF_WELLBEING_FORM as never,
        answers: { feeling, workload: feeling !== 'Struggling', talk: feeling === 'Struggling', ...(feeling === 'Struggling' ? { support: 'Fewer back-to-back night shifts would help.' } : {}) } as never,
        submittedById: person.id, submittedByName: person.displayName, submittedAt: new Date(Date.now() - (index % 6) * 9 * DAY - DAY),
      };
    });
    if (rows.length) {
      await prisma.staffFormResponse.createMany({ data: rows });
      added = true;
    }
  }

  // Each home's rota settings, so the Schedule setup rules have saved values.
  const homes = await prisma.careHome.findMany({ where: { organisationId, deletedAt: null }, select: { id: true } });
  const haveSettings = new Set((await prisma.rotaSettings.findMany({ where: { organisationId }, select: { careHomeId: true } })).map((row) => row.careHomeId));
  const missingSettings = homes.filter((home) => !haveSettings.has(home.id));
  if (missingSettings.length) {
    await prisma.rotaSettings.createMany({ data: missingSettings.map((home) => ({ careHomeId: home.id, organisationId })), skipDuplicates: true });
    added = true;
  }

  // Homes with no rooms get a set, so Rooms and beds and the bed counts are not zero.
  for (const home of homes) {
    if (await prisma.room.count({ where: { careHomeId: home.id, deletedAt: null } })) continue;
    await prisma.room.createMany({
      data: Array.from({ length: 12 }, (_, index) => ({ organisationId, careHomeId: home.id, name: String(index + 1), floor: index < 6 ? 'Ground' : 'First', roomType: index % 4 === 3 ? 'Double' : 'Single', capacity: index % 4 === 3 ? 2 : 1 })),
      skipDuplicates: true,
    });
    added = true;
  }

  // Homes with rooms but nobody in them get staff, residents and shifts.
  if (await seedNewHomes(prisma, organisationId)) added = true;

  // Appointments and care notes for a handful of residents, not only the first.
  const author = (await prisma.user.findFirst({ where: { organisationId, email: 'joseph.mensah@careplusparadise.test' }, select: { id: true, displayName: true } })) ?? (await prisma.user.findFirst({ where: { organisationId }, select: { id: true, displayName: true } }));
  const residents = await prisma.resident.findMany({ where: { organisationId, status: 'ADMITTED' }, select: { id: true, careHomeId: true }, orderBy: { createdAt: 'asc' }, take: 8 });
  if (author && residents.length > 1 && (await prisma.residentAppointment.count({ where: { organisationId } })) < 6) {
    const kinds: Array<{ title: string; kind: string; location: string }> = [
      { title: 'Dentist check-up', kind: 'DENTIST', location: 'Town dental practice' },
      { title: 'Hospital outpatient clinic', kind: 'HOSPITAL', location: 'General hospital' },
      { title: 'Chiropody visit', kind: 'CHIROPODY', location: 'At the home' },
      { title: 'Eye test', kind: 'OPTICIAN', location: 'High Street opticians' },
      { title: 'GP review', kind: 'GP', location: 'GP surgery' },
    ];
    await prisma.residentAppointment.createMany({
      data: residents.slice(1).slice(0, kinds.length).map((resident, index) => ({ organisationId, careHomeId: resident.careHomeId, residentId: resident.id, title: (kinds[index] as typeof kinds[number]).title, kind: (kinds[index] as typeof kinds[number]).kind as never, startsAt: new Date(Date.now() + (index + 2) * 3 * DAY), location: (kinds[index] as typeof kinds[number]).location, createdBy: { id: author.id, name: author.displayName } })),
    });
    added = true;
  }
  if (author && residents.length > 1 && (await prisma.residentCareNote.count({ where: { organisationId } })) < 6) {
    const notes: Array<{ category: string; body: string }> = [
      { category: 'MOOD', body: 'Chatty and in good spirits. Enjoyed the visit from family.' },
      { category: 'SLEEP', body: 'Slept through the night. No night checks needed.' },
      { category: 'EATING_AND_DRINKING', body: 'Ate well at breakfast and lunch. Encouraged fluids through the afternoon.' },
      { category: 'MOBILITY', body: 'Walked to the lounge with the frame, steady throughout.' },
      { category: 'SOCIAL', body: 'Joined the afternoon quiz and chose the music.' },
    ];
    await prisma.residentCareNote.createMany({
      data: residents.slice(1).slice(0, notes.length).map((resident, index) => ({ organisationId, careHomeId: resident.careHomeId, residentId: resident.id, category: (notes[index] as typeof notes[number]).category as never, body: (notes[index] as typeof notes[number]).body, recordedById: author.id, recordedByName: author.displayName, recordedAt: new Date(Date.now() - (index + 1) * 6 * 3_600_000) })),
    });
    added = true;
  }
  return added;
}
