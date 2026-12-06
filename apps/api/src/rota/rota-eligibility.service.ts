import { Injectable } from '@nestjs/common';
import { PrismaService } from '@growthplug-care/db';
import { periodsOverlap, type RotaStaffOption } from '@growthplug-care/shared-types';
import { AccessService } from '../access/access.service';

const DAY = 86_400_000;

/** Whether a person may be put on a shift: active, in the home, and not already working then. */
@Injectable()
export class RotaEligibilityService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly access: AccessService,
  ) {}

  /** Active people who work shifts in the home. */
  async staff(organisationId: string, careHomeId: string): Promise<RotaStaffOption[]> {
    const ids = await this.access.usersWithPermission(organisationId, 'rota:submit', careHomeId);
    const rows = await this.prisma.user.findMany({ where: { id: { in: ids } }, select: { id: true, displayName: true }, orderBy: { displayName: 'asc' } });
    return rows.map((row) => ({ id: row.id, name: row.displayName }));
  }

  /** Why this person cannot take the shift, or null. */
  async blocker(organisationId: string, careHomeId: string, userId: string, shift: { date: string; startAt: Date; endAt: Date }, _requiredSkills: string[], ignoreShiftId?: string): Promise<string | null> {
    const eligible = await this.access.usersWithPermission(organisationId, 'rota:submit', careHomeId);
    if (!eligible.includes(userId)) return 'That person is not active in this home.';
    const nearby = await this.prisma.rotaShift.findMany({
      where: { organisationId, userId, status: { not: 'CANCELLED' }, ...(ignoreShiftId ? { id: { not: ignoreShiftId } } : {}), startAt: { gte: new Date(shift.startAt.getTime() - 2 * DAY), lte: shift.endAt } },
    });
    return nearby.some((other) => periodsOverlap(other, shift)) ? 'They already have a shift at that time.' : null;
  }
}
