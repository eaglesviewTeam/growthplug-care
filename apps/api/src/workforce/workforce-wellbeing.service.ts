import { Injectable } from '@nestjs/common';
import { PrismaService } from '@growthplug-care/db';
import type { RequestUser, StaffWellbeingRow } from '@growthplug-care/shared-types';
import { scopeToOrganisation } from '../common/helpers/organisation-scope.helper';
import { ABSENCE_LOOKBACK_DAYS, MAX_ASSESSED_PEOPLE, SICKNESS_EPISODES_FLAG, STAFF_WELLBEING_FORM_KEY, WELLBEING_CHECK_IN_STALE_DAYS } from './constants/workforce.constants';
import { WorkforcePeopleService } from './workforce-people.service';

const DAY_MS = 86_400_000;

/** Absence over the last year and the wellbeing check-in for each person a manager looks after. */
@Injectable()
export class WorkforceWellbeingService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly people: WorkforcePeopleService,
  ) {}

  async list(user: RequestUser, careHomeId?: string, now = new Date()): Promise<StaffWellbeingRow[]> {
    const and: object[] = [await this.people.visibleTo(user, 'workforce:view')];
    if (careHomeId) and.push(await this.people.membershipFilter([careHomeId]));
    const staff = await this.prisma.user.findMany({
      where: { ...scopeToOrganisation(user.organisationId), accountStatus: { not: 'DEACTIVATED' as const }, employmentStatus: { in: ['ACTIVE', 'ON_LEAVE'] as never[] }, AND: and },
      select: { id: true, displayName: true, jobTitle: true },
      orderBy: { displayName: 'asc' },
      take: MAX_ASSESSED_PEOPLE,
    });
    const ids = staff.map((person) => person.id);
    const since = new Date(now.getTime() - ABSENCE_LOOKBACK_DAYS * DAY_MS);
    const [absences, checkIns] = await Promise.all([
      this.prisma.staffAbsence.findMany({ where: { userId: { in: ids }, status: 'APPROVED', endsOn: { gte: since }, startsOn: { lte: now } }, select: { userId: true, type: true, startsOn: true, endsOn: true } }),
      this.prisma.staffFormResponse.findMany({ where: { staffUserId: { in: ids }, formKey: STAFF_WELLBEING_FORM_KEY }, orderBy: { submittedAt: 'desc' }, select: { staffUserId: true, submittedAt: true } }),
    ]);
    const staleBefore = new Date(now.getTime() - WELLBEING_CHECK_IN_STALE_DAYS * DAY_MS);
    return staff.map((person) => {
      const mine = absences.filter((row) => row.userId === person.id);
      const sickness = mine.filter((row) => row.type === 'SICKNESS');
      const days = mine.reduce((total, row) => total + Math.max(0, Math.round((Math.min(row.endsOn.getTime(), now.getTime()) - Math.max(row.startsOn.getTime(), since.getTime())) / DAY_MS) + 1), 0);
      const last = mine.reduce<Date | null>((latest, row) => (!latest || row.endsOn > latest ? row.endsOn : latest), null);
      const checkIn = checkIns.find((row) => row.staffUserId === person.id)?.submittedAt ?? null;
      return {
        userId: person.id, name: person.displayName, jobTitle: person.jobTitle, sicknessEpisodes: sickness.length, absenceDays: days, lastAbsenceEndedOn: last ? last.toISOString().slice(0, 10) : null, lastCheckInAt: checkIn ? checkIn.toISOString() : null,
        needsAttention: sickness.length >= SICKNESS_EPISODES_FLAG || (checkIn !== null && checkIn < staleBefore),
      };
    }).sort((a, b) => Number(b.needsAttention) - Number(a.needsAttention) || b.absenceDays - a.absenceDays || a.name.localeCompare(b.name));
  }
}
