import { encryptSecret } from '@growthplug-care/shared-utils';
import type { PrismaClient } from '../generated-client';

const DAY = 86_400_000;
const daysAgo = (days: number) => new Date(new Date().setUTCHours(0, 0, 0, 0) - days * DAY);
const daysFromNow = (days: number) => daysAgo(-days);

interface DemoResident {
  home: string;
  first: string;
  last: string;
  preferred?: string;
  born: string;
  gender: string;
  status: 'ENQUIRY' | 'ASSESSMENT' | 'OFFERED' | 'ADMITTED' | 'ON_LEAVE' | 'IN_HOSPITAL' | 'DISCHARGED';
  room?: string;
  admittedDaysAgo?: number;
  funding: string;
  gp?: string;
  allergies?: string[];
  conditions?: string;
  mobility?: string;
  resuscitation?: 'NOT_RECORDED' | 'FOR_RESUSCITATION' | 'DNACPR_IN_PLACE';
  dols?: number;
  keyWorker?: string;
  contact: { name: string; relationship: string; phone: string; nextOfKin?: boolean; attorney?: string };
}

/** Rooms per demo home: 12 single rooms, with the last two shared. */
const ROOM_COUNT = 12;
const DEMO_HOMES = ['OAK', 'WIL', 'ELM'];

const DEMO_RESIDENTS: DemoResident[] = [
  { home: 'OAK', first: 'Margaret', last: 'Ellis', preferred: 'Peggy', born: '1938-04-12', gender: 'Female', status: 'ADMITTED', room: '1', admittedDaysAgo: 420, funding: 'Self-funded', gp: 'Dr Shah', allergies: ['Penicillin'], conditions: 'Type 2 diabetes. Arthritis.', mobility: 'Uses a walking frame.', resuscitation: 'FOR_RESUSCITATION', keyWorker: 'priya', contact: { name: 'Janet Ellis', relationship: 'Daughter', phone: '07700 900101', nextOfKin: true, attorney: 'Both' } },
  { home: 'OAK', first: 'George', last: 'Adeyemi', born: '1934-09-03', gender: 'Male', status: 'ADMITTED', room: '2', admittedDaysAgo: 210, funding: 'Local authority', gp: 'Dr Shah', conditions: 'Vascular dementia.', mobility: 'Needs help to stand.', resuscitation: 'DNACPR_IN_PLACE', dols: 18, keyWorker: 'priya', contact: { name: 'Peter Adeyemi', relationship: 'Son', phone: '07700 900102', nextOfKin: true, attorney: 'Health and welfare' } },
  { home: 'OAK', first: 'Joan', last: 'Reid', born: '1941-01-22', gender: 'Female', status: 'IN_HOSPITAL', room: '3', admittedDaysAgo: 95, funding: 'NHS continuing healthcare', gp: 'Dr Okoye', allergies: ['Latex', 'Shellfish'], conditions: 'Heart failure.', contact: { name: 'Tom Reid', relationship: 'Nephew', phone: '07700 900103', nextOfKin: true } },
  { home: 'OAK', first: 'Arthur', last: 'Clarke', born: '1936-11-30', gender: 'Male', status: 'ON_LEAVE', room: '4', admittedDaysAgo: 600, funding: 'Self-funded', gp: 'Dr Shah', mobility: 'Independent.', contact: { name: 'Susan Clarke', relationship: 'Wife', phone: '07700 900104', nextOfKin: true } },
  { home: 'OAK', first: 'Dorothy', last: 'Mensah', born: '1939-06-08', gender: 'Female', status: 'OFFERED', room: '5', funding: 'Local authority', gp: 'Dr Okoye', contact: { name: 'Grace Mensah', relationship: 'Daughter', phone: '07700 900105', nextOfKin: true } },
  { home: 'OAK', first: 'Walter', last: 'Hughes', born: '1937-02-14', gender: 'Male', status: 'ASSESSMENT', funding: 'Self-funded', contact: { name: 'Ann Hughes', relationship: 'Daughter', phone: '07700 900106' } },
  { home: 'OAK', first: 'Edith', last: 'Barnes', born: '1942-08-19', gender: 'Female', status: 'ENQUIRY', funding: 'Self-funded', contact: { name: 'Mark Barnes', relationship: 'Son', phone: '07700 900107' } },
  { home: 'OAK', first: 'Harold', last: 'Price', born: '1933-05-05', gender: 'Male', status: 'DISCHARGED', admittedDaysAgo: 300, funding: 'Local authority', gp: 'Dr Shah', contact: { name: 'Alice Price', relationship: 'Daughter', phone: '07700 900108', nextOfKin: true } },
  { home: 'WIL', first: 'Mary', last: 'Kowalski', born: '1940-03-27', gender: 'Female', status: 'ADMITTED', room: '1', admittedDaysAgo: 150, funding: 'NHS continuing healthcare', gp: 'Dr Evans', allergies: ['Aspirin'], conditions: 'Parkinson’s disease.', mobility: 'Wheelchair user.', dols: 40, keyWorker: 'willow', contact: { name: 'Piotr Kowalski', relationship: 'Son', phone: '07700 900109', nextOfKin: true, attorney: 'Both' } },
  { home: 'WIL', first: 'Frank', last: 'Doyle', born: '1935-12-02', gender: 'Male', status: 'ADMITTED', room: '2', admittedDaysAgo: 70, funding: 'Self-funded', gp: 'Dr Evans', resuscitation: 'FOR_RESUSCITATION', keyWorker: 'willow', contact: { name: 'Karen Doyle', relationship: 'Daughter', phone: '07700 900110', nextOfKin: true } },
  { home: 'ELM', first: 'Ruth', last: 'Banerjee', born: '1943-07-16', gender: 'Female', status: 'ADMITTED', room: '1', admittedDaysAgo: 35, funding: 'Local authority', gp: 'Dr Lowe', conditions: 'Alzheimer’s disease.', dols: -5, keyWorker: 'elm', contact: { name: 'Ravi Banerjee', relationship: 'Son', phone: '07700 900111', nextOfKin: true, attorney: 'Health and welfare' } },
  { home: 'ELM', first: 'Leonard', last: 'Frost', born: '1938-10-09', gender: 'Male', status: 'ENQUIRY', funding: 'Self-funded', contact: { name: 'Helen Frost', relationship: 'Wife', phone: '07700 900112' } },
];

/** A valid NHS number built from a nine digit base, so the demo records pass the same check as real ones. */
function nhsNumberFor(index: number): string {
  const base = String(943476591 + index * 37).padStart(9, '0').slice(0, 9);
  const sum = base.split('').reduce((total, digit, position) => total + Number(digit) * (10 - position), 0);
  const remainder = sum % 11;
  const check = remainder === 0 ? 0 : 11 - remainder;
  return check === 10 ? nhsNumberFor(index + 1) : `${base}${check}`;
}

/**
 * Rooms for three homes and a dozen residents at every stage of an admission. NHS numbers are encrypted with
 * ENCRYPTION_SECRET when it is set (use the API's own value so the app can read them back); otherwise none are stored.
 * Returns how many residents were created, so the caller can set the RES reference sequence.
 */
export async function seedResidents(
  prisma: PrismaClient,
  context: { organisationId: string; year: number; homes: Map<string, string>; users: Map<string, string> },
): Promise<number> {
  const { organisationId, year, homes, users } = context;
  const secret = process.env['ENCRYPTION_SECRET'];

  const rooms = new Map<string, string>();
  for (const code of DEMO_HOMES) {
    const careHomeId = homes.get(code);
    if (!careHomeId) continue;
    for (let number = 1; number <= ROOM_COUNT; number++) {
      const shared = number > ROOM_COUNT - 2;
      const room = await prisma.room.create({
        data: { organisationId, careHomeId, name: String(number), floor: number <= 6 ? 'Ground' : 'First', roomType: shared ? 'Shared' : 'Single en-suite', capacity: shared ? 2 : 1 },
      });
      rooms.set(`${code}:${number}`, room.id);
    }
  }

  let count = 0;
  for (const [index, plan] of DEMO_RESIDENTS.entries()) {
    const careHomeId = homes.get(plan.home);
    if (!careHomeId) continue;
    count++;
    const roomId = plan.room ? rooms.get(`${plan.home}:${plan.room}`) : undefined;
    const occupying = ['ADMITTED', 'ON_LEAVE', 'IN_HOSPITAL'].includes(plan.status);
    const admissionDate = plan.admittedDaysAgo ? daysAgo(plan.admittedDaysAgo) : null;
    const resident = await prisma.resident.create({
      data: {
        organisationId,
        careHomeId,
        reference: `RES-${year}-${String(count).padStart(4, '0')}`,
        firstName: plan.first,
        lastName: plan.last,
        preferredName: plan.preferred,
        dateOfBirth: new Date(`${plan.born}T00:00:00Z`),
        gender: plan.gender,
        nhsNumberEncrypted: secret ? encryptSecret(nhsNumberFor(index), secret) : null,
        status: plan.status,
        roomId: plan.status === 'DISCHARGED' ? null : (roomId ?? null),
        enquiryDate: daysAgo((plan.admittedDaysAgo ?? 14) + 30),
        admissionDate,
        dischargeDate: plan.status === 'DISCHARGED' ? daysAgo(20) : null,
        dischargeReason: plan.status === 'DISCHARGED' ? 'Moved to be nearer family.' : null,
        fundingType: plan.funding,
        gpName: plan.gp ?? null,
        gpPractice: plan.gp ? 'Seaview Surgery' : null,
        allergies: plan.allergies ?? [],
        medicalConditions: plan.conditions ?? null,
        mobility: plan.mobility ?? null,
        resuscitationStatus: plan.resuscitation ?? 'NOT_RECORDED',
        dolsInPlace: plan.dols !== undefined,
        dolsExpiry: plan.dols !== undefined ? daysFromNow(plan.dols) : null,
        lackOfCapacity: plan.dols !== undefined,
        keyWorkerId: plan.keyWorker ? users.get(plan.keyWorker) : null,
        createdBy: { id: users.get('sarah'), name: 'Sarah Mitchell' },
      },
    });
    await prisma.residentContact.create({
      data: {
        organisationId,
        residentId: resident.id,
        name: plan.contact.name,
        relationship: plan.contact.relationship,
        phone: plan.contact.phone,
        isNextOfKin: plan.contact.nextOfKin ?? false,
        isEmergencyContact: true,
        hasLastingPowerOfAttorney: !!plan.contact.attorney,
        powerOfAttorneyType: plan.contact.attorney ?? null,
      },
    });
    if (roomId && admissionDate && (occupying || plan.status === 'DISCHARGED')) {
      await prisma.residentRoomAllocation.create({
        data: { organisationId, residentId: resident.id, roomId, fromDate: admissionDate, toDate: plan.status === 'DISCHARGED' ? daysAgo(20) : null, reason: 'Admission' },
      });
    }
    if (occupying) {
      await prisma.residentRecordEntry.create({
        data: { organisationId, residentId: resident.id, category: 'Family contact', body: 'Demonstration entry: family visited and were pleased with the settling-in.', authorId: users.get('oakfield') ?? '', authorName: 'David Okafor', occurredAt: daysAgo(3) },
      });
    }
  }

  // Rooms follow who is in them: a room holding a resident is occupied, and one held for an offer is reserved.
  for (const room of await prisma.room.findMany({ where: { organisationId }, select: { id: true, capacity: true } })) {
    const occupants = await prisma.resident.count({ where: { roomId: room.id, status: { in: ['ADMITTED', 'ON_LEAVE', 'IN_HOSPITAL'] } } });
    const reservations = await prisma.resident.count({ where: { roomId: room.id, status: 'OFFERED' } });
    const status = occupants >= room.capacity ? 'OCCUPIED' : reservations > 0 ? 'RESERVED' : 'AVAILABLE';
    if (status !== 'AVAILABLE') await prisma.room.update({ where: { id: room.id }, data: { status } });
  }
  return count;
}
