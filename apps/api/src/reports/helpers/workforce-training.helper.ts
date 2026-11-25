import type { PrismaService } from '@growthplug-care/db';
import { matchesAudience, trainingStatus, type Audience, type TrainingStatus } from '@growthplug-care/shared-types';
import type { ReportContext } from '../interfaces/report-definition.interface';

export interface TrainingRow {
  userId: string;
  employeeId: string | null;
  name: string;
  jobTitle: string | null;
  managerId: string | null;
  careHomeId: string;
  courseId: string;
  courseName: string;
  courseCategory: string | null;
  completedAt: Date | null;
  expiresAt: Date | null;
  status: TrainingStatus;
}

/**
 * One row per person per mandatory course that applies to them, with whether it is in date.
 * A person is included when they work in at least one of the homes the report covers.
 */
export async function loadTrainingRows(prisma: PrismaService, context: ReportContext, options: { managerId?: string; category?: string } = {}): Promise<TrainingRow[]> {
  const courses = await prisma.trainingCourse.findMany({
    where: { organisationId: context.organisationId, isActive: true, isMandatory: true, ...(options.category ? { category: options.category } : {}) },
    select: { id: true, name: true, category: true, audience: true },
  });
  if (!courses.length || !context.homeIds.length) return [];
  const allHomes = await prisma.careHome.findMany({ where: { organisationId: context.organisationId }, select: { id: true, regionId: true } });
  const homesByRegion = new Map<string, string[]>();
  for (const home of allHomes) if (home.regionId) homesByRegion.set(home.regionId, [...(homesByRegion.get(home.regionId) ?? []), home.id]);
  const wanted = new Set(context.homeIds);

  const people = await prisma.user.findMany({
    where: { organisationId: context.organisationId, employmentStatus: { not: 'LEFT' }, ...(options.managerId ? { reportingManagerId: options.managerId } : {}) },
    select: {
      id: true,
      employeeId: true,
      displayName: true,
      jobTitle: true,
      departmentId: true,
      reportingManagerId: true,
      assignments: { where: { OR: [{ expiresAt: null }, { expiresAt: { gt: context.today } }] }, select: { scopeType: true, regionId: true, careHomeId: true, role: { select: { key: true } } } },
    },
  });
  const records = await prisma.trainingRecord.findMany({
    where: { organisationId: context.organisationId, userId: { in: people.map((person) => person.id) }, courseId: { in: courses.map((course) => course.id) } },
    select: { userId: true, courseId: true, completedAt: true, expiresAt: true },
  });
  const byPersonCourse = new Map<string, Array<{ completedAt: Date; expiresAt: Date | null }>>();
  for (const record of records) {
    const key = `${record.userId}:${record.courseId}`;
    byPersonCourse.set(key, [...(byPersonCourse.get(key) ?? []), { completedAt: record.completedAt, expiresAt: record.expiresAt }]);
  }

  const rows: TrainingRow[] = [];
  for (const person of people) {
    const homeIds = new Set<string>();
    for (const assignment of person.assignments) {
      if (assignment.scopeType === 'ORGANISATION') allHomes.forEach((home) => homeIds.add(home.id));
      else if (assignment.scopeType === 'REGION' && assignment.regionId) (homesByRegion.get(assignment.regionId) ?? []).forEach((id) => homeIds.add(id));
      else if (assignment.careHomeId) homeIds.add(assignment.careHomeId);
    }
    const covered = [...homeIds].filter((id) => wanted.has(id));
    if (!covered.length) continue;
    const subject = { jobTitle: person.jobTitle, departmentId: person.departmentId, roleKeys: person.assignments.map((assignment) => assignment.role.key), careHomeIds: [...homeIds] };
    for (const course of courses) {
      if (!matchesAudience(course.audience as Audience, subject)) continue;
      const completions = byPersonCourse.get(`${person.id}:${course.id}`) ?? [];
      const latest = completions.length ? completions.reduce((best, entry) => (entry.completedAt > best.completedAt ? entry : best)) : null;
      rows.push({
        userId: person.id,
        employeeId: person.employeeId,
        name: person.displayName,
        jobTitle: person.jobTitle,
        managerId: person.reportingManagerId,
        careHomeId: covered[0],
        courseId: course.id,
        courseName: course.name,
        courseCategory: course.category,
        completedAt: latest?.completedAt ?? null,
        expiresAt: latest?.expiresAt ?? null,
        status: trainingStatus(completions, context.today),
      });
    }
  }
  return rows;
}
