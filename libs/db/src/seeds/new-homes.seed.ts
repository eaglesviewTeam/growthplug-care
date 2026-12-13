import { randomUUID } from 'node:crypto';
import { STANDARD_SHIFT_TEMPLATES, shiftPeriod } from '@growthplug-care/shared-types';
import type { PrismaClient } from '../generated-client';
import { DEMO_SHIFT_TIMES, DEMO_STAFFING } from './demo-rota.constants';

const DAY = 86_400_000;
const daysAgo = (days: number) => new Date(new Date().setUTCHours(0, 0, 0, 0) - days * DAY);

const STAFF = [
  { first: 'Emma', last: 'Walsh', jobTitle: 'Home Manager', role: 'home_manager' },
  { first: 'Tunde', last: 'Bello', jobTitle: 'Senior Carer', role: 'staff_member' },
  { first: 'Hannah', last: 'Price', jobTitle: 'Care Assistant', role: 'staff_member' },
  { first: 'Kwame', last: 'Asante', jobTitle: 'Night Care Assistant', role: 'staff_member' },
];

const RESIDENTS = [
  { first: 'Beatrice', last: 'Holt', born: '1937-03-14', gender: 'Female', funding: 'Self-funded', gp: 'Dr Patel', conditions: 'Type 2 diabetes.', mobility: 'Walking frame.', contact: ['Peter Holt', 'Son', '07700 900201'] },
  { first: 'Cyril', last: 'Newman', born: '1935-08-29', gender: 'Male', funding: 'Local authority', gp: 'Dr Patel', conditions: 'Parkinson’s disease.', mobility: 'Wheelchair for distance.', contact: ['Linda Newman', 'Daughter', '07700 900202'] },
  { first: 'Eileen', last: 'Fraser', born: '1940-12-02', gender: 'Female', funding: 'NHS continuing healthcare', gp: 'Dr Okafor', conditions: 'Mixed dementia.', mobility: 'Needs help to walk.', contact: ['Iain Fraser', 'Son', '07700 900203'] },
  { first: 'Stanley', last: 'Whyte', born: '1938-05-21', gender: 'Male', funding: 'Self-funded', gp: 'Dr Okafor', conditions: 'Heart failure.', mobility: 'Independent indoors.', contact: ['Carol Whyte', 'Wife', '07700 900204'] },
  { first: 'Gladys', last: 'Moran', born: '1942-10-09', gender: 'Female', funding: 'Local authority', gp: 'Dr Patel', conditions: 'Osteoarthritis.', mobility: 'Walking stick.', contact: ['Sean Moran', 'Nephew', '07700 900205'] },
  { first: 'Reginald', last: 'Kay', born: '1933-01-17', gender: 'Male', funding: 'Self-funded', gp: 'Dr Okafor', conditions: 'Macular degeneration.', mobility: 'Independent.', contact: ['Judith Kay', 'Daughter', '07700 900206'] },
];

/**
 * Homes that were set up with rooms but nobody in them get staff, residents, a week of shifts and the standard shift
 * templates, so every home's pages have something to show. It skips a home that already has residents.
 */
export async function seedNewHomes(prisma: PrismaClient, organisationId: string): Promise<boolean> {
  let added = false;
  const year = new Date().getUTCFullYear();
  const homes = await prisma.careHome.findMany({ where: { organisationId, deletedAt: null }, select: { id: true, name: true } });
  const roles = await prisma.role.findMany({ where: { organisationId }, select: { id: true, key: true } });
  const template = await prisma.user.findFirst({ where: { organisationId, email: 'sarah.mitchell@careplusparadise.test' }, select: { id: true, passwordHash: true } });
  if (!template) return false;
  const courses = await prisma.trainingCourse.findMany({ where: { organisationId, isActive: true }, select: { id: true, validityMonths: true } });
  const sequence = await prisma.referenceSequence.findUnique({ where: { organisationId_prefix_year: { organisationId, prefix: 'RES', year } } });
  let resNumber = sequence?.lastValue ?? (await prisma.resident.count({ where: { organisationId } }));

  for (const home of homes) {
    if (await prisma.resident.count({ where: { organisationId, careHomeId: home.id } })) continue;
    const slug = home.name.toLowerCase().replace(/[^a-z]+/g, '');
    const rooms = await prisma.room.findMany({ where: { careHomeId: home.id, deletedAt: null }, orderBy: { name: 'asc' }, take: RESIDENTS.length });

    // Staff, each with their role in this home and a full set of training.
    const staff = [];
    for (const [index, person] of STAFF.entries()) {
      const email = `${person.first.toLowerCase()}.${person.last.toLowerCase()}.${slug}@careplusparadise.test`;
      if (await prisma.user.count({ where: { email } })) continue;
      const role = roles.find((row) => row.key === person.role) ?? roles.find((row) => row.key === 'staff_member');
      if (!role) continue;
      const user = await prisma.user.create({
        data: { id: randomUUID(), organisationId, firstName: person.first, lastName: person.last, displayName: `${person.first} ${person.last}`, email, jobTitle: `${person.jobTitle}, ${home.name}`, passwordHash: template.passwordHash, accountStatus: 'ACTIVE', activatedAt: new Date() },
      });
      await prisma.userRoleAssignment.create({ data: { organisationId, userId: user.id, roleId: role.id, scopeType: 'CARE_HOME', careHomeId: home.id } });
      if (courses.length) await prisma.trainingRecord.createMany({ data: courses.map((course, position) => ({ organisationId, userId: user.id, courseId: course.id, completedAt: daysAgo(40 + position * 15 + index * 3), expiresAt: course.validityMonths ? new Date(daysAgo(40 + position * 15).getTime() + course.validityMonths * 30 * DAY) : null, recordedById: template.id })) });
      staff.push(user);
    }

    // Residents settled into the first rooms, each with a contact.
    for (const [index, plan] of RESIDENTS.entries()) {
      const room = rooms[index];
      resNumber += 1;
      const admitted = daysAgo(60 + index * 40);
      const resident = await prisma.resident.create({
        data: {
          organisationId, careHomeId: home.id, reference: `RES-${year}-${String(resNumber).padStart(4, '0')}`, firstName: plan.first, lastName: plan.last, dateOfBirth: new Date(`${plan.born}T00:00:00Z`), gender: plan.gender,
          status: 'ADMITTED', roomId: room?.id ?? null, enquiryDate: new Date(admitted.getTime() - 30 * DAY), admissionDate: admitted, fundingType: plan.funding, gpName: plan.gp, gpPractice: 'Seaview Surgery', allergies: [], medicalConditions: plan.conditions, mobility: plan.mobility,
          resuscitationStatus: 'NOT_RECORDED', keyWorkerId: staff[1 + (index % 2)]?.id ?? null, createdBy: { id: template.id, name: 'Sarah Mitchell' },
        },
      });
      await prisma.residentContact.create({ data: { organisationId, residentId: resident.id, name: plan.contact[0] as string, relationship: plan.contact[1] as string, phone: plan.contact[2] as string, isNextOfKin: true, isEmergencyContact: true } });
      if (room) await prisma.residentRoomAllocation.create({ data: { organisationId, residentId: resident.id, roomId: room.id, fromDate: admitted, reason: 'Admission' } });
    }
    const occupied = rooms.slice(0, RESIDENTS.length).map((room) => room.id);
    if (occupied.length) await prisma.room.updateMany({ where: { id: { in: occupied } }, data: { status: 'OCCUPIED' } });

    // Shift templates, minimum staffing and a week of published shifts.
    await prisma.rotaShiftTemplate.createMany({ data: STANDARD_SHIFT_TEMPLATES.map((entry) => ({ ...entry, organisationId, careHomeId: home.id })) });
    await prisma.staffingRequirement.createMany({ data: DEMO_STAFFING.map((requirement) => ({ ...requirement, organisationId, careHomeId: home.id })) });
    const kinds = ['EARLY', 'LATE', 'NIGHT'] as const;
    const shifts = [];
    for (let offset = 0; offset < 7; offset++) {
      const date = new Date(Date.now() + offset * DAY).toISOString().slice(0, 10);
      for (const [position, kind] of kinds.entries()) {
        const times = DEMO_SHIFT_TIMES[kind];
        const worker = staff[(offset + position) % Math.max(staff.length, 1)];
        shifts.push({ organisationId, careHomeId: home.id, ...times, ...shiftPeriod(date, times.startTime, times.endTime), userId: worker?.id ?? null, shiftDate: new Date(date), shiftType: kind, status: 'PUBLISHED' as const, publishedAt: new Date(), createdById: template.id });
      }
    }
    await prisma.rotaShift.createMany({ data: shifts });
    added = true;
  }
  if (added) await prisma.referenceSequence.upsert({ where: { organisationId_prefix_year: { organisationId, prefix: 'RES', year } }, create: { organisationId, prefix: 'RES', year, lastValue: resNumber }, update: { lastValue: resNumber } });
  return added;
}
