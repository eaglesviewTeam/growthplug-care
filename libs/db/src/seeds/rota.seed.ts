import { STANDARD_SHIFT_TEMPLATES, careClock, shiftPeriod } from '@growthplug-care/shared-types';
import type { PrismaClient } from '../generated-client';
import { DEMO_CONTRACTS, DEMO_OVERTIME_CATEGORIES, DEMO_SHIFTS, DEMO_SHIFT_TIMES, DEMO_STAFFING, type DemoShift } from './demo-rota.constants';

const DAY = 86_400_000;
const MINUTE = 60_000;
const OVERTIME_THRESHOLD_MINUTES = 15;

interface RotaSeedContext {
  organisationId: string;
  homes: Map<string, string>;
  users: Map<string, string>;
}

/** A schedule for Oakfield House around today: worked shifts with timesheets, cover gaps, leave and requests. */
export async function seedRota(prisma: PrismaClient, context: RotaSeedContext): Promise<number> {
  const { organisationId, homes, users } = context;
  const careHomeId = homes.get('OAK') as string;
  const user = (key: string) => users.get(key) as string;
  const manager = user('oakfield');
  const today = Date.parse(careClock(new Date()).date);
  const dateAt = (offset: number) => new Date(today + offset * DAY).toISOString().slice(0, 10);
  const home = { organisationId, careHomeId };

  await prisma.rotaShiftTemplate.createMany({ data: STANDARD_SHIFT_TEMPLATES.map((template) => ({ ...template, ...home })) });
  await prisma.staffingRequirement.createMany({ data: DEMO_STAFFING.map((requirement) => ({ ...requirement, ...home })) });
  await prisma.staffContract.createMany({ data: DEMO_CONTRACTS.map(({ person, ...contract }) => ({ ...contract, organisationId, userId: user(person) })) });
  const categories: string[] = [];
  for (const category of DEMO_OVERTIME_CATEGORIES) categories.push((await prisma.overtimeCategory.create({ data: { ...category, ...home } })).id);

  const shiftIds = new Map<string, string>();
  for (const plan of DEMO_SHIFTS) {
    const times = DEMO_SHIFT_TIMES[plan.template];
    const date = dateAt(plan.day);
    const period = shiftPeriod(date, times.startTime, times.endTime);
    const shift = await prisma.rotaShift.create({
      data: { ...home, ...times, ...period, userId: plan.person ? user(plan.person) : null, shiftDate: new Date(date), shiftType: plan.template, status: plan.draft ? 'DRAFT' : 'PUBLISHED', publishedAt: plan.draft ? null : new Date(), createdById: manager },
    });
    shiftIds.set(`${plan.person}:${plan.day}`, shift.id);
    if (plan.worked && plan.person) await recordWorked(shift.id, user(plan.person), new Date(date), period, times.breakMinutes, plan.worked);
  }

  async function recordWorked(shiftId: string, userId: string, workDate: Date, period: { startAt: Date; endAt: Date }, breakMinutes: number, worked: NonNullable<DemoShift['worked']>) {
    const clockInAt = new Date(period.startAt.getTime() + worked.lateIn * MINUTE);
    const clockOutAt = new Date(period.endAt.getTime() + worked.overrun * MINUTE);
    const breakStart = new Date(period.startAt.getTime() + 240 * MINUTE);
    await prisma.attendanceRecord.create({
      data: { ...home, shiftId, userId, clockInAt, clockInMethod: 'MOBILE', clockOutAt, clockOutMethod: 'MOBILE', recordedById: userId, breaks: { create: [{ startAt: breakStart, endAt: new Date(breakStart.getTime() + breakMinutes * MINUTE) }] } },
    });
    const scheduledMinutes = Math.round((period.endAt.getTime() - period.startAt.getTime()) / MINUTE) - breakMinutes;
    const actualMinutes = Math.round((clockOutAt.getTime() - clockInAt.getTime()) / MINUTE) - breakMinutes;
    const over = actualMinutes - scheduledMinutes;
    const extraMinutes = over > OVERTIME_THRESHOLD_MINUTES ? over : 0;
    const approvedOvertimeMinutes = worked.approvedOvertime ? extraMinutes : 0;
    const status = worked.timesheet;
    const checked = status === 'VERIFIED' || status === 'APPROVED';
    await prisma.timesheet.create({
      data: {
        ...home, shiftId, userId, workDate, scheduledMinutes, clockInAt, clockOutAt, breakMinutes, actualMinutes, extraMinutes,
        overtimeStatus: !extraMinutes ? 'NONE' : worked.approvedOvertime ? 'APPROVED' : 'PENDING',
        approvedOvertimeMinutes, overtimeCategoryId: approvedOvertimeMinutes ? categories[0] : null,
        payableMinutes: Math.min(actualMinutes, scheduledMinutes) + approvedOvertimeMinutes, status, employeeNote: worked.note,
        submittedAt: status === 'OPEN' ? null : clockOutAt, verifiedById: checked ? manager : null, verifiedAt: checked ? clockOutAt : null,
        approvedById: status === 'APPROVED' ? manager : null, approvedAt: status === 'APPROVED' ? clockOutAt : null,
      },
    });
  }

  await prisma.staffAbsence.createMany({
    data: [
      { ...home, userId: user('joseph'), type: 'ANNUAL', startsOn: new Date(dateAt(9)), endsOn: new Date(dateAt(11)), status: 'APPROVED', requestedById: user('joseph'), decidedById: manager, decidedAt: new Date() },
      { ...home, userId: user('priya'), type: 'ANNUAL', startsOn: new Date(dateAt(16)), endsOn: new Date(dateAt(17)), note: 'Family visit.', requestedById: user('priya') },
    ],
  });
  await prisma.staffAvailability.create({ data: { ...home, userId: user('joseph'), date: new Date(dateAt(6)), isAvailable: true, note: 'Can take an extra shift.' } });
  await prisma.shiftRequest.create({ data: { ...home, shiftId: shiftIds.get('priya:5') as string, kind: 'SWAP', requestedById: user('priya'), proposedUserId: user('joseph'), note: 'Parents evening at school.' } });
  const missed = DEMO_SHIFT_TIMES.LATE;
  const period = shiftPeriod(dateAt(-2), missed.startTime, missed.endTime);
  await prisma.attendanceCorrection.create({
    data: { ...home, shiftId: shiftIds.get('joseph:-2') as string, userId: user('joseph'), clockInAt: period.startAt, clockOutAt: period.endAt, breakMinutes: missed.breakMinutes, reason: 'My phone was flat, so I could not clock in.', requestedById: user('joseph') },
  });
  await prisma.careHandover.create({ data: { ...home, note: 'Front door keypad is sticking. Maintenance have been told.', isImportant: true, authorId: user('joseph'), authorName: 'Joseph Mensah' } });
  return DEMO_SHIFTS.length;
}
