import { Injectable } from '@nestjs/common';
import { PrismaService } from '@growthplug-care/db';
import { periodsOverlap, type RotaStaffOption } from '@growthplug-care/shared-types';
import { AccessService } from '../access/access.service';
import { RotaSkillsService } from './rota-skills.service';

const DAY = 86_400_000;

/** Whether a person may be put on a shift: active, in the home, not absent, qualified and not already working then. */
@Injectable()
export class RotaEligibilityService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly access: AccessService,
    private readonly skills: RotaSkillsService,
  ) {}

  /** Active people who work shifts in the home. */
  async staff(organisationId: string, careHomeId: string): Promise<RotaStaffOption[]> {
    const ids = await this.access.usersWithPermission(organisationId, 'rota:submit', careHomeId);
    const rows = await this.prisma.user.findMany({ where: { id: { in: ids }, employmentStatus: { in: ['ACTIVE', 'ON_LEAVE'] } }, select: { id: true, displayName: true }, orderBy: { displayName: 'asc' } });
    return rows.map((row) => ({ id: row.id, name: row.displayName }));
  }

  /** Why this person cannot take the shift, or null. */
  async blocker(organisationId: string, careHomeId: string, userId: string, shift: { date: string; startAt: Date; endAt: Date }, requiredSkills: string[], ignoreShiftId?: string): Promise<string | null> {
    if (!(await this.staff(organisationId, careHomeId)).some((person) => person.id === userId)) return 'That person is not active in this home.';
    const day = new Date(shift.date);
    if (await this.prisma.staffAbsence.count({ where: { organisationId, userId, startsOn: { lte: day }, endsOn: { gte: day }, OR: [{ status: 'APPROVED' }, { status: 'PENDING', type: 'SICKNESS' }] } })) return 'They are absent on that date.';
    if (requiredSkills.length) {
      const holds = await this.skills.holder(organisationId, [userId]);
      const missing = requiredSkills.filter((skill) => skill.trim() && !holds(userId, skill, shift.date));
      if (missing.length) return `There is no current record that they hold ${missing.join(', ')}.`;
    }
    const nearby = await this.prisma.rotaShift.findMany({
      where: { organisationId, userId, status: { not: 'CANCELLED' }, ...(ignoreShiftId ? { id: { not: ignoreShiftId } } : {}), startAt: { gte: new Date(shift.startAt.getTime() - 2 * DAY), lte: shift.endAt } },
    });
    return nearby.some((other) => periodsOverlap(other, shift)) ? 'They already have a shift at that time.' : null;
  }
}
