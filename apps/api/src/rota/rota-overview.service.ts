import { Injectable } from '@nestjs/common';
import { PrismaService } from '@growthplug-care/db';
import { hasPermission, type RequestUser, type RotaOverview } from '@growthplug-care/shared-types';
import { RotaOverviewQueryDto } from './dto/rota-staffing.dto';
import { lateMinutes, workedMinutes } from './helpers/attendance.helper';
import { workedHours } from './helpers/rota-flags.helper';
import { RotaEligibilityService } from './rota-eligibility.service';
import { RotaHomeService } from './rota-home.service';

const SHIFT_CAP = 20_000;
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
    return {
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
