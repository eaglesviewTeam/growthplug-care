import { BadRequestException, Injectable } from '@nestjs/common';
import { PrismaService, type RotaShift } from '@growthplug-care/db';
import { ROTA_MAXIMUM_RANGE_DAYS, datesBetween, type CoverCandidate, type RequestUser, type RotaFlag } from '@growthplug-care/shared-types';
import { RotaHomeRangeDto } from './dto/rota-staffing.dto';
import { rotaFlags, weekStart, workedHours } from './helpers/rota-flags.helper';
import type { FlagShift } from './interfaces/rota-flags.interface';
import { RotaEligibilityService } from './rota-eligibility.service';
import { RotaHomeService } from './rota-home.service';
import { RotaShiftsService } from './rota-shifts.service';
import { RotaSkillsService } from './rota-skills.service';
import { RotaViewService } from './rota-view.service';

const DAY = 86_400_000;
const shiftDay = (offsetFrom: string, days: number) => new Date(Date.parse(offsetFrom) + days * DAY);

/** Gaps and risks in the schedule, and who could cover a shift. Rule-based: the manager decides. */
@Injectable()
export class RotaFlagsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly homes: RotaHomeService,
    private readonly skills: RotaSkillsService,
    private readonly eligibility: RotaEligibilityService,
    private readonly shifts: RotaShiftsService,
    private readonly views: RotaViewService,
  ) {}

  async flags(user: RequestUser, query: RotaHomeRangeDto): Promise<RotaFlag[]> {
    await this.homes.require(user, 'rota:view', query.careHomeId);
    const dates = datesBetween(query.from, query.to);
    if (!dates.length || dates.length > ROTA_MAXIMUM_RANGE_DAYS) throw new BadRequestException(`Choose between 1 and ${ROTA_MAXIMUM_RANGE_DAYS} days.`);
    const organisationId = user.organisationId as string;
    const around = { gte: shiftDay(query.from, -7), lte: shiftDay(query.to, 7) };
    const own = await this.prisma.rotaShift.findMany({ where: { organisationId, careHomeId: query.careHomeId, status: { not: 'CANCELLED' }, shiftDate: around } });
    const userIds = [...new Set(own.map((row) => row.userId).filter((id): id is string => !!id))];
    // People who work across homes count towards limits and clashes with their other shifts too.
    const elsewhere = userIds.length ? await this.prisma.rotaShift.findMany({ where: { organisationId, userId: { in: userIds }, careHomeId: { not: query.careHomeId }, status: { not: 'CANCELLED' }, shiftDate: around } }) : [];
    const [requirements, departments, absences, settings, names, holds] = await Promise.all([
      this.prisma.staffingRequirement.findMany({ where: { organisationId, careHomeId: query.careHomeId } }),
      this.prisma.department.findMany({ where: { organisationId, careHomeId: query.careHomeId }, select: { id: true, name: true } }),
      this.absences(organisationId, userIds, around.gte, around.lte),
      this.homes.settings(query.careHomeId),
      this.views.userNames(userIds),
      this.skills.holder(organisationId, userIds),
    ]);
    const units = new Map(departments.map((row) => [row.id, row.name]));
    const flags = rotaFlags({
      dates,
      shifts: [...own, ...elsewhere.map((row) => ({ ...row, shiftType: 'ELSEWHERE', requiredSkills: [], departmentId: null }))].map((row) => this.toFlagShift(row)),
      requirements: requirements.map((row) => ({ ...row, departmentName: row.departmentId ? units.get(row.departmentId) ?? null : null })),
      absences, names, holds, maximumWeeklyHours: settings.maximumWeeklyHours, minimumRestHours: settings.minimumRestHours,
    });
    const foreign = new Set(elsewhere.map((row) => row.id));
    return flags.filter((flag) => !flag.shiftId || !foreign.has(flag.shiftId) || flag.kind === 'CONFLICT' || flag.kind === 'SHORT_REST');
  }

  async cover(user: RequestUser, shiftId: string): Promise<CoverCandidate[]> {
    const shift = await this.shifts.require(user, shiftId, 'rota:edit');
    const date = shift.shiftDate.toISOString().slice(0, 10);
    const staff = (await this.eligibility.staff(shift.organisationId, shift.careHomeId)).filter((person) => person.id !== shift.userId);
    const ids = staff.map((person) => person.id);
    const monday = weekStart(date);
    const [settings, availability, week] = await Promise.all([
      this.homes.settings(shift.careHomeId),
      this.prisma.staffAvailability.findMany({ where: { organisationId: shift.organisationId, careHomeId: shift.careHomeId, userId: { in: ids }, date: shift.shiftDate } }),
      this.prisma.rotaShift.findMany({ where: { organisationId: shift.organisationId, userId: { in: ids }, status: { not: 'CANCELLED' }, shiftDate: { gte: shiftDay(monday, -1), lte: shiftDay(monday, 7) } } }),
    ]);
    const candidates: CoverCandidate[] = [];
    for (const person of staff) {
      const blocker = await this.eligibility.blocker(shift.organisationId, shift.careHomeId, person.id, { date, startAt: shift.startAt, endAt: shift.endAt }, shift.requiredSkills, shift.id);
      const mine = week.filter((row) => row.userId === person.id);
      const weekHours = Math.round(mine.filter((row) => weekStart(row.shiftDate.toISOString().slice(0, 10)) === monday).reduce((total, row) => total + workedHours(row), 0) * 10) / 10;
      const warnings: string[] = [];
      if (weekHours + workedHours(shift) > settings.maximumWeeklyHours) warnings.push('Would go over the weekly hours limit.');
      const rest = settings.minimumRestHours * 3_600_000;
      if (mine.some((row) => (shift.startAt >= row.endAt && shift.startAt.getTime() - row.endAt.getTime() < rest) || (row.startAt >= shift.endAt && row.startAt.getTime() - shift.endAt.getTime() < rest))) warnings.push('Would have too little rest.');
      const said = availability.find((row) => row.userId === person.id);
      candidates.push({ userId: person.id, name: person.name, blocker, availability: said ? (said.isAvailable ? 'AVAILABLE' : 'UNAVAILABLE') : 'NOT_SAID', weekHours, warnings });
    }
    const rank = (candidate: CoverCandidate) => (candidate.blocker ? 100 : 0) + (candidate.availability === 'UNAVAILABLE' ? 10 : candidate.availability === 'AVAILABLE' ? 0 : 1) + candidate.warnings.length * 5;
    return candidates.sort((a, b) => rank(a) - rank(b) || a.weekHours - b.weekHours);
  }

  /** Approved absences, and sickness as soon as it is reported. */
  async absences(organisationId: string, userIds: string[], from: Date, to: Date) {
    const rows = await this.prisma.staffAbsence.findMany({ where: { organisationId, userId: { in: userIds }, startsOn: { lte: to }, endsOn: { gte: from }, OR: [{ status: 'APPROVED' }, { status: 'PENDING', type: 'SICKNESS' }] } });
    return rows.map((row) => ({ userId: row.userId, startsOn: row.startsOn.toISOString().slice(0, 10), endsOn: row.endsOn.toISOString().slice(0, 10) }));
  }

  private toFlagShift(row: RotaShift): FlagShift {
    return { id: row.id, userId: row.userId, departmentId: row.departmentId, date: row.shiftDate.toISOString().slice(0, 10), shiftType: row.shiftType, startTime: row.startTime, endTime: row.endTime, startAt: row.startAt, endAt: row.endAt, breakMinutes: row.breakMinutes, requiredSkills: row.requiredSkills };
  }
}
