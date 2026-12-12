import { Injectable } from '@nestjs/common';
import { PrismaService, type RotaShift } from '@growthplug-care/db';
import type { RotaShiftType, RotaShiftView } from '@growthplug-care/shared-types';

/** Turns shift records into what screens show, looking up the names in one go. */
@Injectable()
export class RotaViewService {
  constructor(private readonly prisma: PrismaService) {}

  async userNames(ids: Array<string | null>): Promise<Map<string, string>> {
    const rows = await this.prisma.user.findMany({ where: { id: { in: [...new Set(ids.filter((id): id is string => !!id))] } }, select: { id: true, displayName: true } });
    return new Map(rows.map((row) => [row.id, row.displayName]));
  }

  async homeNames(organisationId: string): Promise<Map<string, string>> {
    const rows = await this.prisma.careHome.findMany({ where: { organisationId }, select: { id: true, name: true } });
    return new Map(rows.map((row) => [row.id, row.name]));
  }

  async many(rows: RotaShift[]): Promise<RotaShiftView[]> {
    if (!rows.length) return [];
    const [users, homes, departments] = await Promise.all([
      this.userNames(rows.map((row) => row.userId)),
      this.homeNames(rows[0].organisationId),
      this.prisma.department.findMany({ where: { id: { in: rows.map((row) => row.departmentId).filter((id): id is string => !!id) } }, select: { id: true, name: true } }),
    ]);
    const units = new Map(departments.map((row) => [row.id, row.name]));
    return rows.map((row) => ({
      id: row.id, careHomeId: row.careHomeId, careHomeName: homes.get(row.careHomeId) ?? '', departmentId: row.departmentId, departmentName: row.departmentId ? units.get(row.departmentId) ?? null : null,
      userId: row.userId, userName: row.userId ? users.get(row.userId) ?? 'Unknown' : null, shiftDate: row.shiftDate.toISOString().slice(0, 10), startTime: row.startTime, endTime: row.endTime,
      startAt: row.startAt.toISOString(), endAt: row.endAt.toISOString(), breakMinutes: row.breakMinutes, shiftType: row.shiftType as RotaShiftType, status: row.status, requiredSkills: row.requiredSkills, residentIds: row.residentIds, staffRequired: row.staffRequired, notes: row.notes,
    }));
  }

  async one(row: RotaShift): Promise<RotaShiftView> {
    return (await this.many([row]))[0];
  }
}
