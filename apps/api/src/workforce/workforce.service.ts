import { Injectable } from '@nestjs/common';
import { PrismaService } from '@growthplug-care/db';
import { startOfUtcDay } from '@growthplug-care/shared-utils';
import {
  EMPLOYMENT_STATUSES,
  homeScopeFor,
  trainingCompliancePercent,
  type MyTraining,
  type OutstandingRow,
  type Paginated,
  type RequestUser,
  type WorkforceDetail,
  type WorkforceRow,
  type WorkforceStats,
  type WorkforceSummary,
} from '@growthplug-care/shared-types';
import { Pagination } from '../common/dto/pagination.dto';
import { enumFilter, scopeToOrganisation, searchFilter } from '../common/helpers/organisation-scope.helper';
import { ASSESSED_EMPLOYMENT_STATUSES, MAX_ASSESSED_PEOPLE } from './constants/workforce.constants';
import { ListOutstandingDto, ListWorkforceDto, SummaryQueryDto } from './dto/workforce.dto';
import { toCompetencyView, toRecordView, toQualificationView, toRegistrationView, toRequirementView, toReviewView, toRow } from './helpers/workforce.mapper';
import { WORKFORCE_USER_SELECT } from './helpers/workforce-user.select';
import type { AssessedPerson, WorkforceUserRow } from './interfaces/workforce-people.interface';
import { WorkforceAssessmentService } from './workforce-assessment.service';
import { WorkforcePeopleService } from './workforce-people.service';

/** The register, a person's page, the manager's outstanding list, summaries and dashboard counts. */
@Injectable()
export class WorkforceService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly people: WorkforcePeopleService,
    private readonly assessment: WorkforceAssessmentService,
  ) {}

  // ── register ──────────────────────────────────────────────────────────────
  async list(user: RequestUser, query: ListWorkforceDto): Promise<Paginated<WorkforceRow>> {
    const where = await this.registerWhere(user, query);
    const today = startOfUtcDay();
    if (query.complianceState) {
      const everyone = await this.prisma.user.findMany({ where, select: WORKFORCE_USER_SELECT, orderBy: { displayName: 'asc' }, take: MAX_ASSESSED_PEOPLE });
      const rows = (await this.assessment.assess(user.organisationId, everyone as WorkforceUserRow[], today)).map(toRow).filter((row) => row.state === query.complianceState);
      const page = rows.slice(query.skip, query.skip + (query.limit ?? 20));
      return Pagination.of(page, rows.length, query) as unknown as Paginated<WorkforceRow>;
    }
    const [users, total] = await Promise.all([
      this.prisma.user.findMany({ where, select: WORKFORCE_USER_SELECT, orderBy: { displayName: 'asc' }, skip: query.skip, take: query.limit }),
      this.prisma.user.count({ where }),
    ]);
    const assessed = await this.assessment.assess(user.organisationId, users as WorkforceUserRow[], today);
    return Pagination.of(assessed.map(toRow), total, query) as unknown as Paginated<WorkforceRow>;
  }

  // ── one person ────────────────────────────────────────────────────────────
  async detail(user: RequestUser, userId: string): Promise<WorkforceDetail> {
    const { row } = await this.people.require(user, 'workforce:view', userId);
    const today = startOfUtcDay();
    const [assessed] = await this.assessment.assess(user.organisationId, [row], today);
    const where = { organisationId: user.organisationId, userId };
    const [records, qualifications, registrations, competencies, reviews] = await Promise.all([
      this.prisma.trainingRecord.findMany({ where, include: { course: { select: { code: true, name: true } } }, orderBy: { completedAt: 'desc' } }),
      this.prisma.staffQualification.findMany({ where, orderBy: { awardedAt: 'desc' } }),
      this.prisma.staffRegistration.findMany({ where, orderBy: { expiresAt: 'asc' } }),
      this.prisma.staffCompetency.findMany({ where, orderBy: { assessedAt: 'desc' } }),
      this.prisma.staffReview.findMany({ where, orderBy: { occurredAt: 'desc' } }),
    ]);
    const names = await this.names([...competencies.map((entry) => entry.assessorId), ...reviews.map((entry) => entry.conductedById)]);
    const homeIds = assessed.placement.homes.map((home) => home.id);
    return {
      ...toRow(assessed),
      requirements: assessed.assessment.requirements.map(toRequirementView),
      records: records.map(toRecordView),
      qualifications: qualifications.map(toQualificationView),
      registrations: registrations.map((entry) => toRegistrationView(entry, today)),
      competencies: competencies.map((entry) => toCompetencyView(entry, names.get(entry.assessorId ?? '') ?? null, today)),
      reviews: reviews.map((entry) => toReviewView(entry, names.get(entry.conductedById ?? '') ?? null)),
      nextSupervisionDue: assessed.assessment.nextSupervisionDue?.toISOString() ?? null,
      nextAppraisalDue: assessed.assessment.nextAppraisalDue?.toISOString() ?? null,
      permissions: { canRecord: this.people.canAct(user, 'workforce:create', homeIds), canEdit: this.people.canAct(user, 'workforce:edit', homeIds) },
    };
  }

  /** What the signed-in person owes. No workforce permission needed: it is their own record. */
  async me(user: RequestUser): Promise<MyTraining> {
    const row = await this.prisma.user.findFirst({ where: scopeToOrganisation(user.organisationId, { id: user.id }), select: WORKFORCE_USER_SELECT });
    const today = startOfUtcDay();
    const [assessed] = await this.assessment.assess(user.organisationId, [row as WorkforceUserRow], today);
    const where = { organisationId: user.organisationId, userId: user.id };
    const [records, registrations] = await Promise.all([
      this.prisma.trainingRecord.findMany({ where, include: { course: { select: { code: true, name: true } } }, orderBy: { completedAt: 'desc' } }),
      this.prisma.staffRegistration.findMany({ where, orderBy: { expiresAt: 'asc' } }),
    ]);
    return {
      percent: assessed.assessment.percent,
      requirements: assessed.assessment.requirements.map(toRequirementView),
      records: records.map(toRecordView),
      registrations: registrations.map((entry) => toRegistrationView(entry, today)),
      nextSupervisionDue: assessed.assessment.nextSupervisionDue?.toISOString() ?? null,
      nextAppraisalDue: assessed.assessment.nextAppraisalDue?.toISOString() ?? null,
    };
  }

  // ── monitoring ────────────────────────────────────────────────────────────
  async outstanding(user: RequestUser, query: ListOutstandingDto): Promise<Paginated<OutstandingRow>> {
    const assessed = await this.assessedStaff(user, query);
    const rows: OutstandingRow[] = [];
    for (const entry of assessed) {
      const items = entry.assessment.items.filter((item) => (!query.kind || item.kind === query.kind) && (!query.courseId || item.courseId === query.courseId));
      if (items.length) rows.push({ id: entry.user.id, name: entry.user.displayName, jobTitle: entry.user.jobTitle, employeeId: entry.user.employeeId, homes: entry.placement.homes, manager: entry.user.reportingManager, items });
    }
    rows.sort((left, right) => right.items.length - left.items.length || left.name.localeCompare(right.name));
    return Pagination.of(rows.slice(query.skip, query.skip + (query.limit ?? 20)), rows.length, query) as unknown as Paginated<OutstandingRow>;
  }

  async summary(user: RequestUser, query: SummaryQueryDto): Promise<WorkforceSummary> {
    const assessed = await this.assessedStaff(user, query);
    const homeMap = new Map<string, { name: string; people: Set<string>; statuses: string[]; expired: number; missing: number }>();
    const courseMap = new Map<string, { code: string; name: string; required: number; compliant: number; expiring: number; expired: number; missing: number }>();
    for (const entry of assessed) {
      for (const home of entry.placement.homes) {
        if (query.careHomeId && home.id !== query.careHomeId) continue;
        const bucket = homeMap.get(home.id) ?? { name: home.name, people: new Set<string>(), statuses: [], expired: 0, missing: 0 };
        bucket.people.add(entry.user.id);
        bucket.statuses.push(...entry.assessment.requirements.map((requirement) => requirement.status));
        bucket.expired += entry.assessment.expired;
        bucket.missing += entry.assessment.missing;
        homeMap.set(home.id, bucket);
      }
      for (const requirement of entry.assessment.requirements) {
        const bucket = courseMap.get(requirement.course.id) ?? { code: requirement.course.code, name: requirement.course.name, required: 0, compliant: 0, expiring: 0, expired: 0, missing: 0 };
        bucket.required++;
        if (requirement.status === 'COMPLIANT') bucket.compliant++;
        if (requirement.status === 'EXPIRING') bucket.expiring++;
        if (requirement.status === 'EXPIRED') bucket.expired++;
        if (requirement.status === 'MISSING') bucket.missing++;
        courseMap.set(requirement.course.id, bucket);
      }
    }
    return {
      byHome: [...homeMap].map(([careHomeId, bucket]) => ({ careHomeId, careHomeName: bucket.name, staffCount: bucket.people.size, trainingCompliancePercent: trainingCompliancePercent(bucket.statuses as never[]), expired: bucket.expired, missing: bucket.missing })).sort((left, right) => left.trainingCompliancePercent - right.trainingCompliancePercent),
      byCourse: [...courseMap].map(([courseId, bucket]) => ({ courseId, ...bucket, percent: bucket.required ? Math.round(((bucket.compliant + bucket.expiring) / bucket.required) * 100) : 100 })).sort((left, right) => left.percent - right.percent),
    };
  }

  /** Counts for dashboards, limited to the given homes. */
  async stats(user: RequestUser, homeIds: string[]): Promise<WorkforceStats> {
    const empty: WorkforceStats = { staffCount: 0, trainingCompliancePercent: 100, expired: 0, expiring: 0, missing: 0, registrationsExpiring: 0, reviewsOverdue: 0 };
    if (!homeIds.length) return empty;
    const where = { ...scopeToOrganisation(user.organisationId), ...this.staffFilter(), ...(await this.people.membershipFilter(homeIds)) };
    const users = await this.prisma.user.findMany({ where, select: WORKFORCE_USER_SELECT, take: MAX_ASSESSED_PEOPLE });
    const assessed = await this.assessment.assess(user.organisationId, users as WorkforceUserRow[], startOfUtcDay());
    const statuses = assessed.flatMap((entry) => entry.assessment.requirements.map((requirement) => requirement.status));
    return {
      staffCount: assessed.length,
      trainingCompliancePercent: trainingCompliancePercent(statuses),
      expired: assessed.reduce((sum, entry) => sum + entry.assessment.expired, 0),
      expiring: assessed.reduce((sum, entry) => sum + entry.assessment.expiring, 0),
      missing: assessed.reduce((sum, entry) => sum + entry.assessment.missing, 0),
      registrationsExpiring: assessed.filter((entry) => ['DUE_SOON', 'OVERDUE'].includes(entry.assessment.registrationState)).length,
      reviewsOverdue: assessed.filter((entry) => entry.assessment.supervisionState === 'OVERDUE' || entry.assessment.appraisalState === 'OVERDUE').length,
    };
  }

  /** The stats for everything the caller can see, for the stats endpoint. */
  statsForUser(user: RequestUser): Promise<WorkforceStats> {
    const scope = homeScopeFor(user.access, 'workforce:view');
    return this.stats(user, scope.all ? user.access.allHomeIds : scope.homeIds);
  }

  // ── helpers ───────────────────────────────────────────────────────────────
  private staffFilter() {
    return { accountStatus: { not: 'DEACTIVATED' as const }, employmentStatus: { in: [...ASSESSED_EMPLOYMENT_STATUSES] as never[] } };
  }

  private async registerWhere(user: RequestUser, query: ListWorkforceDto) {
    const and: object[] = [await this.people.visibleTo(user, 'workforce:view')];
    if (query.careHomeId) and.push(await this.people.membershipFilter([query.careHomeId]));
    return {
      ...scopeToOrganisation(user.organisationId),
      accountStatus: { not: 'DEACTIVATED' as const },
      ...enumFilter(query.status, EMPLOYMENT_STATUSES, 'employmentStatus'),
      ...(query.departmentId ? { departmentId: query.departmentId } : {}),
      ...(query.managerId ? { reportingManagerId: query.managerId } : {}),
      ...searchFilter(query.search, ['displayName', 'email', 'jobTitle', 'employeeId']),
      AND: and,
    };
  }

  /** Everyone in scope who is expected to keep up with requirements, already assessed. */
  private async assessedStaff(user: RequestUser, query: { careHomeId?: string; departmentId?: string; managerId?: string }): Promise<AssessedPerson[]> {
    const and: object[] = [await this.people.visibleTo(user, 'workforce:view')];
    if (query.careHomeId) and.push(await this.people.membershipFilter([query.careHomeId]));
    const where = { ...scopeToOrganisation(user.organisationId), ...this.staffFilter(), ...(query.departmentId ? { departmentId: query.departmentId } : {}), ...(query.managerId ? { reportingManagerId: query.managerId } : {}), AND: and };
    const users = await this.prisma.user.findMany({ where, select: WORKFORCE_USER_SELECT, orderBy: { displayName: 'asc' }, take: MAX_ASSESSED_PEOPLE });
    return this.assessment.assess(user.organisationId, users as WorkforceUserRow[], startOfUtcDay());
  }

  private async names(ids: Array<string | null>): Promise<Map<string, string>> {
    const unique = [...new Set(ids.filter((id): id is string => !!id))];
    if (!unique.length) return new Map();
    const rows = await this.prisma.user.findMany({ where: { id: { in: unique } }, select: { id: true, displayName: true } });
    return new Map(rows.map((row) => [row.id, row.displayName]));
  }
}
