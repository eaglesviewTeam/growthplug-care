import { Injectable } from '@nestjs/common';
import { PrismaService } from '@growthplug-care/db';
import { hasPermission, type RequestUser, type RotaOverview, type RotaOverviewRole, type RotaOverviewShift } from '@growthplug-care/shared-types';
import { RotaOverviewQueryDto } from './dto/rota-staffing.dto';
import { lateMinutes, workedMinutes } from './helpers/attendance.helper';
import { workedHours } from './helpers/rota-flags.helper';
import { RotaEligibilityService } from './rota-eligibility.service';
import { RotaHomeService } from './rota-home.service';

const SHIFT_CAP = 20_000;
const SHIFT_LIST_CAP = 500;
const NO_TITLE = 'No job title';
const round = (value: number) => Math.round(value * 10) / 10;

/** The workforce picture for one home, or for every home the person may see, over a range of dates. */
@Injectable()
export class RotaOverviewService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly homes: RotaHomeService,
    private readonly eligibility: RotaEligibilityService,
  ) {}

  async overview(user: RequestUser, query: RotaOverviewQueryDto): Promise<RotaOverview> {
    const organisationId = user.organisationId as string;
    let homeIds: string[];
    if (query.careHomeId) {
      await this.homes.require(user, 'rota:view', query.careHomeId);
      homeIds = [query.careHomeId];
    } else {
      const all = await this.prisma.careHome.findMany({ where: { organisationId }, select: { id: true } });
      homeIds = all.map((home) => home.id).filter((id) => hasPermission(user.access, 'rota:view', id));
    }
    const range = { gte: new Date(query.from), lte: new Date(query.to) };
    const base = { organisationId, careHomeId: { in: homeIds } };
    const [staffByHome, shifts, settingsByHome, onDuty, absences, sheets, pendingTimesheets] = await Promise.all([
      Promise.all(homeIds.map((homeId) => this.eligibility.staff(organisationId, homeId))),
      this.prisma.rotaShift.findMany({ where: { ...base, status: { not: 'CANCELLED' }, shiftDate: range }, take: SHIFT_CAP }),
      Promise.all(homeIds.map(async (homeId) => [homeId, await this.homes.settings(homeId)] as const)),
      this.prisma.attendanceRecord.count({ where: { ...base, clockInAt: { gte: new Date(Date.now() - 86_400_000) }, clockOutAt: null } }),
      this.prisma.staffAbsence.findMany({ where: { ...base, startsOn: { lte: range.lte }, endsOn: { gte: range.gte }, OR: [{ status: 'APPROVED' }, { status: 'PENDING', type: 'SICKNESS' }] }, select: { userId: true } }),
      this.prisma.timesheet.aggregate({ where: { ...base, workDate: range }, _sum: { approvedOvertimeMinutes: true } }),
      this.prisma.timesheet.count({ where: { ...base, status: { in: ['SUBMITTED', 'VERIFIED'] } } }),
    ]);
    const staff = [...new Map(staffByHome.flat().map((person) => [person.id, person])).values()];
    const graceByHome = new Map(settingsByHome.map(([homeId, settings]) => [homeId, settings.lateGraceMinutes]));
    const records = await this.prisma.attendanceRecord.findMany({ where: { shiftId: { in: shifts.map((row) => row.id) } }, include: { breaks: true } });
    const byShift = new Map(shifts.map((row) => [row.id, row]));
    const filled = shifts.filter((row) => row.userId);
    const [people, homes] = await Promise.all([
      this.prisma.user.findMany({ where: { id: { in: [...new Set([...staff.map((person) => person.id), ...filled.map((row) => row.userId as string)])] } }, select: { id: true, displayName: true, jobTitle: true } }),
      this.prisma.careHome.findMany({ where: { id: { in: homeIds } }, select: { id: true, name: true } }),
    ]);
    const personById = new Map(people.map((person) => [person.id, person]));
    const homeName = new Map(homes.map((home) => [home.id, home.name]));
    const recordByShift = new Map(records.map((record) => [record.shiftId, record]));
    const titleOf = (userId: string) => personById.get(userId)?.jobTitle?.trim() || NO_TITLE;
    const rosteredIds = new Set(filled.map((row) => row.userId as string));
    const onDutyIds = new Set(records.filter((record) => record.clockInAt && !record.clockOutAt).map((record) => record.userId));
    const roles = new Map<string, RotaOverviewRole>();
    for (const person of staff) {
      const role = titleOf(person.id);
      const entry = roles.get(role) ?? { role, employees: 0, rostered: 0, onDuty: 0 };
      entry.employees += 1;
      if (rosteredIds.has(person.id)) entry.rostered += 1;
      if (onDutyIds.has(person.id)) entry.onDuty += 1;
      roles.set(role, entry);
    }
    const shiftList: RotaOverviewShift[] = [...shifts]
      .sort((a, b) => a.startAt.getTime() - b.startAt.getTime())
      .slice(0, SHIFT_LIST_CAP)
      .map((row) => {
        const record = recordByShift.get(row.id);
        return {
          id: row.id, careHomeName: homeName.get(row.careHomeId) ?? '', shiftDate: row.shiftDate.toISOString().slice(0, 10), startTime: row.startTime, endTime: row.endTime, shiftType: row.shiftType, staffRequired: row.staffRequired,
          staffName: row.userId ? personById.get(row.userId)?.displayName ?? null : null, role: row.userId ? titleOf(row.userId) : null,
          clockInAt: record?.clockInAt?.toISOString() ?? null, clockOutAt: record?.clockOutAt?.toISOString() ?? null,
        };
      });
    return {
      byRole: [...roles.values()].sort((a, b) => b.employees - a.employees || a.role.localeCompare(b.role)),
      shifts: shiftList,
      from: query.from,
      to: query.to,
      employees: staff.length,
      scheduledEmployees: new Set(filled.map((row) => row.userId)).size,
      onDuty,
      unfilledShifts: shifts.length - filled.length,
      coverage: shifts.length ? Math.round((filled.length / shifts.length) * 100) : 0,
      absences: new Set(absences.map((row) => row.userId)).size,
      lateArrivals: records.filter((record) => lateMinutes(byShift.get(record.shiftId) as (typeof shifts)[number], record.clockInAt, graceByHome.get(record.careHomeId) ?? 0) > 0).length,
      scheduledHours: round(filled.reduce((total, row) => total + workedHours(row), 0)),
      actualHours: round(records.reduce((total, record) => total + (workedMinutes(record) ?? 0), 0) / 60),
      overtimeHours: round((sheets._sum.approvedOvertimeMinutes ?? 0) / 60),
      pendingTimesheets,
    };
  }
}
