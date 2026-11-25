import { Injectable } from '@nestjs/common';
import { PrismaService } from '@growthplug-care/db';
import { matchesAudience, trainingStatus, type Audience, type AudienceSubject, type RequestUser } from '@growthplug-care/shared-types';
import { startOfUtcDay } from '@growthplug-care/shared-utils';
import { AccessService } from '../access/access.service';
import { scopeToOrganisation } from '../common/helpers/organisation-scope.helper';
import type { AcknowledgementFigures, TrainingFigures } from './interfaces/people-figures.interface';

const emptyTraining = (): TrainingFigures => ({ peopleCount: 0, requiredCount: 0, inDateCount: 0, expired: 0, expiring: 0, missing: 0, peopleOutstanding: 0 });
const emptyAcknowledgements = (): AcknowledgementFigures => ({ total: 0, acknowledged: 0, outstanding: 0, overdue: 0 });

/**
 * Policy acknowledgement and mandatory training figures for the dashboards.
 * Read straight from the records with the shared audience and training helpers, so the dashboards do not depend on the
 * document and workforce screens. A person is counted in every home they belong to.
 */
@Injectable()
export class DashboardPeopleService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly access: AccessService,
  ) {}

  /** The homes among `homeIds` the user may see under a permission, or null when none (the section is then hidden). */
  permittedHomes(user: RequestUser, key: 'document:view' | 'workforce:view', homeIds: string[]): string[] | null {
    const scope = this.access.scope(user, key);
    const allowed = scope.all ? homeIds : homeIds.filter((id) => scope.homeIds.includes(id));
    return allowed.length ? allowed : null;
  }

  async acknowledgements(user: RequestUser, homeIds: string[], includeWithoutHome: boolean): Promise<{ total: AcknowledgementFigures; byHome: Map<string, AcknowledgementFigures> }> {
    const today = startOfUtcDay();
    const where = {
      ...scopeToOrganisation(user.organisationId),
      status: { in: ['PENDING', 'ACKNOWLEDGED'] as Array<'PENDING' | 'ACKNOWLEDGED'> },
      OR: [{ careHomeId: { in: homeIds } }, ...(includeWithoutHome ? [{ careHomeId: null }] : [])],
    };
    const [groups, overdueGroups] = await Promise.all([
      this.prisma.documentAcknowledgement.groupBy({ by: ['careHomeId', 'status'], where, _count: true }),
      this.prisma.documentAcknowledgement.groupBy({ by: ['careHomeId'], where: { ...where, status: 'PENDING', dueDate: { lt: today } }, _count: true }),
    ]);
    const byHome = new Map<string, AcknowledgementFigures>();
    const total = emptyAcknowledgements();
    for (const group of groups) {
      const figures = group.careHomeId ? (byHome.get(group.careHomeId) ?? emptyAcknowledgements()) : emptyAcknowledgements();
      figures.total += group._count;
      total.total += group._count;
      if (group.status === 'ACKNOWLEDGED') {
        figures.acknowledged += group._count;
        total.acknowledged += group._count;
      } else {
        figures.outstanding += group._count;
        total.outstanding += group._count;
      }
      if (group.careHomeId) byHome.set(group.careHomeId, figures);
    }
    for (const group of overdueGroups) {
      total.overdue += group._count;
      if (group.careHomeId) {
        const figures = byHome.get(group.careHomeId);
        if (figures) figures.overdue += group._count;
      }
    }
    return { total, byHome };
  }

  async training(user: RequestUser, homeIds: string[]): Promise<{ total: TrainingFigures; byHome: Map<string, TrainingFigures> }> {
    const organisationId = user.organisationId;
    const today = startOfUtcDay();
    const wanted = new Set(homeIds);
    const [homes, courses] = await Promise.all([
      this.prisma.careHome.findMany({ where: scopeToOrganisation(organisationId, { id: { in: homeIds } }), select: { id: true, regionId: true } }),
      this.prisma.trainingCourse.findMany({ where: scopeToOrganisation(organisationId, { isActive: true, isMandatory: true }) }),
    ]);
    const total = emptyTraining();
    const byHome = new Map<string, TrainingFigures>(homeIds.map((id) => [id, emptyTraining()]));
    if (!courses.length) return this.countPeopleOnly(organisationId, homes, wanted, total, byHome);

    const people = await this.peopleInHomes(organisationId, homes, wanted);
    if (!people.length) return { total, byHome };
    const records = await this.prisma.trainingRecord.findMany({
      where: scopeToOrganisation(organisationId, { userId: { in: people.map((person) => person.id) }, courseId: { in: courses.map((course) => course.id) } }),
      select: { userId: true, courseId: true, completedAt: true, expiresAt: true },
    });
    const completions = new Map<string, Array<{ completedAt: Date; expiresAt: Date | null }>>();
    for (const record of records) {
      const key = `${record.userId}:${record.courseId}`;
      completions.set(key, [...(completions.get(key) ?? []), { completedAt: record.completedAt, expiresAt: record.expiresAt }]);
    }

    for (const person of people) {
      const subject: AudienceSubject = { jobTitle: person.jobTitle, departmentId: person.departmentId, roleKeys: person.roleKeys, careHomeIds: person.homeIds };
      const own = emptyTraining();
      own.peopleCount = 1;
      for (const course of courses) {
        if (!matchesAudience(course.audience as Audience, subject)) continue;
        const status = trainingStatus(completions.get(`${person.id}:${course.id}`) ?? [], today);
        own.requiredCount += 1;
        if (status === 'COMPLIANT' || status === 'EXPIRING') own.inDateCount += 1;
        if (status === 'EXPIRED') own.expired += 1;
        if (status === 'EXPIRING') own.expiring += 1;
        if (status === 'MISSING') own.missing += 1;
      }
      if (own.expired + own.missing > 0) own.peopleOutstanding = 1;
      this.add(total, own);
      for (const homeId of person.homeIds) this.add(byHome.get(homeId) as TrainingFigures, own);
    }
    return { total, byHome };
  }

  private add(target: TrainingFigures, own: TrainingFigures) {
    target.peopleCount += own.peopleCount;
    target.requiredCount += own.requiredCount;
    target.inDateCount += own.inDateCount;
    target.expired += own.expired;
    target.expiring += own.expiring;
    target.missing += own.missing;
    target.peopleOutstanding += own.peopleOutstanding;
  }

  private async countPeopleOnly(organisationId: string, homes: Array<{ id: string; regionId: string | null }>, wanted: Set<string>, total: TrainingFigures, byHome: Map<string, TrainingFigures>) {
    for (const person of await this.peopleInHomes(organisationId, homes, wanted)) {
      total.peopleCount += 1;
      for (const homeId of person.homeIds) (byHome.get(homeId) as TrainingFigures).peopleCount += 1;
    }
    return { total, byHome };
  }

  /** Current staff with the homes they belong to (care home assignments, plus every home of a region they cover). */
  private async peopleInHomes(organisationId: string, homes: Array<{ id: string; regionId: string | null }>, wanted: Set<string>) {
    const now = new Date();
    const users = await this.prisma.user.findMany({
      where: scopeToOrganisation(organisationId, { employmentStatus: { in: ['ACTIVE', 'ON_LEAVE'] }, accountStatus: { not: 'DEACTIVATED' } }),
      select: {
        id: true,
        jobTitle: true,
        departmentId: true,
        assignments: { where: { OR: [{ expiresAt: null }, { expiresAt: { gt: now } }] }, select: { scopeType: true, regionId: true, careHomeId: true, role: { select: { key: true } } } },
      },
    });
    const homesByRegion = new Map<string, string[]>();
    for (const home of homes) if (home.regionId) homesByRegion.set(home.regionId, [...(homesByRegion.get(home.regionId) ?? []), home.id]);
    return users
      .map((user) => {
        const homeIds = new Set<string>();
        for (const assignment of user.assignments) {
          if (assignment.scopeType === 'CARE_HOME' && assignment.careHomeId && wanted.has(assignment.careHomeId)) homeIds.add(assignment.careHomeId);
          if (assignment.scopeType === 'REGION' && assignment.regionId) for (const id of homesByRegion.get(assignment.regionId) ?? []) homeIds.add(id);
        }
        return { id: user.id, jobTitle: user.jobTitle, departmentId: user.departmentId, roleKeys: [...new Set(user.assignments.map((assignment) => assignment.role.key))], homeIds: [...homeIds] };
      })
      .filter((person) => person.homeIds.length > 0);
  }
}
