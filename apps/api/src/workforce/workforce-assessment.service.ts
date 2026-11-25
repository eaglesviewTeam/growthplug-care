import { Injectable } from '@nestjs/common';
import { PrismaService } from '@growthplug-care/db';
import type { Audience, StaffReviewKind } from '@growthplug-care/shared-types';
import { scopeToOrganisation } from '../common/helpers/organisation-scope.helper';
import { assessPerson } from './helpers/person-assessment.helper';
import type { AssessedPerson, WorkforceUserRow } from './interfaces/workforce-people.interface';
import type { AssessableCourse } from './interfaces/person-assessment.interface';
import { WorkforcePeopleService } from './workforce-people.service';

/** Loads what each person has on record and works out where they stand. One query per register, not per person. */
@Injectable()
export class WorkforceAssessmentService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly people: WorkforcePeopleService,
  ) {}

  async activeCourses(organisationId: string): Promise<AssessableCourse[]> {
    const rows = await this.prisma.trainingCourse.findMany({ where: scopeToOrganisation(organisationId, { isActive: true }), orderBy: { name: 'asc' } });
    return rows.map((row) => ({ id: row.id, code: row.code, name: row.name, category: row.category, audience: row.audience as Audience, isActive: row.isActive, isMandatory: row.isMandatory }));
  }

  async assess(organisationId: string, users: WorkforceUserRow[], today: Date): Promise<AssessedPerson[]> {
    if (!users.length) return [];
    const ids = users.map((entry) => entry.id);
    const where = { organisationId, userId: { in: ids } };
    const [courses, placements, records, registrations, competencies, reviews] = await Promise.all([
      this.activeCourses(organisationId),
      this.people.placements(organisationId, ids),
      this.prisma.trainingRecord.findMany({ where, select: { id: true, userId: true, courseId: true, completedAt: true, expiresAt: true } }),
      this.prisma.staffRegistration.findMany({ where, select: { userId: true, body: true, expiresAt: true } }),
      this.prisma.staffCompetency.findMany({ where, select: { userId: true, competency: true, assessedAt: true, isCompetent: true, nextDueAt: true } }),
      this.prisma.staffReview.findMany({ where, select: { userId: true, type: true, occurredAt: true, nextDueAt: true } }),
    ]);
    const byUser = <T extends { userId: string }>(rows: T[]) => {
      const map = new Map<string, T[]>();
      for (const row of rows) map.set(row.userId, [...(map.get(row.userId) ?? []), row]);
      return map;
    };
    const recordsByUser = byUser(records);
    const registrationsByUser = byUser(registrations);
    const competenciesByUser = byUser(competencies);
    const reviewsByUser = byUser(reviews);
    return users.map((entry) => {
      const placement = placements.get(entry.id) ?? { homes: [], roleKeys: [] };
      const assessment = assessPerson(
        {
          courses,
          subject: { jobTitle: entry.jobTitle, departmentId: entry.departmentId, roleKeys: placement.roleKeys, careHomeIds: placement.homes.map((home) => home.id) },
          records: recordsByUser.get(entry.id) ?? [],
          registrations: registrationsByUser.get(entry.id) ?? [],
          competencies: competenciesByUser.get(entry.id) ?? [],
          reviews: (reviewsByUser.get(entry.id) ?? []).map((review) => ({ ...review, type: review.type as StaffReviewKind })),
        },
        today,
      );
      return { user: entry, placement, assessment };
    });
  }
}
