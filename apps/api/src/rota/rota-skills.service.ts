import { Injectable } from '@nestjs/common';
import { PrismaService } from '@growthplug-care/db';

/**
 * What each person can currently show they hold: qualifications, completed training, professional
 * registrations and competencies, all from the workforce records. Shift skills are matched by name.
 */
@Injectable()
export class RotaSkillsService {
  constructor(private readonly prisma: PrismaService) {}

  async holder(organisationId: string, userIds: string[]): Promise<(userId: string, skill: string, date: string) => boolean> {
    const where = { organisationId, userId: { in: userIds } };
    const [qualifications, training, registrations, competencies] = await Promise.all([
      this.prisma.staffQualification.findMany({ where: { ...where, deletedAt: null }, select: { userId: true, title: true } }),
      this.prisma.trainingRecord.findMany({ where, select: { userId: true, expiresAt: true, course: { select: { name: true, code: true } } } }),
      this.prisma.staffRegistration.findMany({ where: { ...where, deletedAt: null }, select: { userId: true, body: true, expiresAt: true } }),
      this.prisma.staffCompetency.findMany({ where: { ...where, deletedAt: null, isCompetent: true }, select: { userId: true, competency: true, nextDueAt: true } }),
    ]);
    const held = new Map<string, Array<string | null>>();
    const add = (userId: string, name: string, until: Date | null) => {
      const key = `${userId}:${name.trim().toLowerCase()}`;
      held.set(key, [...(held.get(key) ?? []), until ? until.toISOString().slice(0, 10) : null]);
    };
    for (const row of qualifications) add(row.userId, row.title, null);
    for (const row of training) {
      add(row.userId, row.course.name, row.expiresAt);
      add(row.userId, row.course.code, row.expiresAt);
    }
    for (const row of registrations) add(row.userId, row.body, row.expiresAt);
    for (const row of competencies) add(row.userId, row.competency, row.nextDueAt);
    return (userId, skill, date) => (held.get(`${userId}:${skill.trim().toLowerCase()}`) ?? []).some((until) => until === null || until >= date);
  }
}
