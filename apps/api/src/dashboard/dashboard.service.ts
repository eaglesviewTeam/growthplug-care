import { Injectable } from '@nestjs/common';
import { PrismaService } from '@growthplug-care/db';
import { startOfUtcDay } from '@growthplug-care/shared-utils';
import { homeScopeFor, type DashboardOverview, type DashboardPolicySummary, type DashboardWorkforceSummary, type HomeComparisonRow, type RequestUser } from '@growthplug-care/shared-types';
import { AccessService } from '../access/access.service';
import { ActionsService } from '../actions/actions.service';
import { ComplaintsService } from '../complaints/complaints.service';
import { IncidentsService } from '../incidents/incidents.service';
import { RisksService } from '../risks/risks.service';
import { SafeguardingService } from '../safeguarding/safeguarding.service';
import { DashboardOperationsService } from './dashboard-operations.service';
import { AuditsService } from '../audits/audits.service';
import { ComplianceRegisterService } from '../compliance/compliance-register.service';
import { computeComplianceScore } from '../compliance/helpers/compliance-score.helper';
import { scopeToOrganisation } from '../common/helpers/organisation-scope.helper';
import { DashboardPeopleService } from './dashboard-people.service';
import { DashboardQueryDto } from './dto/dashboard.dto';

const UPCOMING_LIMIT = 8;
const ACTIVITY_LIMIT = 8;
const OPEN_TASK_STATUSES = ['OPEN', 'IN_PROGRESS'] as const;

/** Every figure is aggregated on the server from live records; nothing is stored or typed in. */
@Injectable()
export class DashboardService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly access: AccessService,
    private readonly compliance: ComplianceRegisterService,
    private readonly audits: AuditsService,
    private readonly actions: ActionsService,
    private readonly operations: DashboardOperationsService,
    private readonly incidents: IncidentsService,
    private readonly safeguarding: SafeguardingService,
    private readonly risks: RisksService,
    private readonly complaints: ComplaintsService,
    private readonly people: DashboardPeopleService,
  ) {}

  async overview(user: RequestUser, query: DashboardQueryDto): Promise<DashboardOverview> {
    const today = startOfUtcDay();
    const tomorrow = new Date(today.getTime() + 86_400_000);
    const homes = await this.visibleHomes(user, query);
    const homeIds = homes.map((home) => home.id);
    const canSeeCompliance = homeScopeFor(user.access, 'compliance:view').homeIds.length > 0 || user.access.organisation.includes('compliance:view');

    const canSeeAudits = this.access.scope(user, 'audit:view').homeIds.length > 0 || user.access.organisation.includes('audit:view');
    const canSee = (key: 'incident:view' | 'risk:view' | 'complaint:view' | 'safeguarding:view') => this.access.scope(user, key).homeIds.length > 0 || user.access.organisation.includes(key);
    const [tasks, compliance, upcoming, activity, audits, actions, incidents, safeguarding, risks, complaints, policies, workforce, operations] = await Promise.all([
      this.taskSummary(user, today, tomorrow),
      canSeeCompliance ? this.complianceSummary(user, homeIds, today) : Promise.resolve(null),
      canSeeCompliance ? this.upcomingReviews(user, homeIds, today) : Promise.resolve([]),
      this.recentActivity(user, homeIds),
      canSeeAudits ? this.audits.stats(user, homeIds) : Promise.resolve(null),
      this.actions.stats(user, homeIds),
      canSee('incident:view') ? this.incidents.stats(user, homeIds) : Promise.resolve(null),
      canSee('safeguarding:view') ? this.safeguarding.stats(user, homeIds) : Promise.resolve(null),
      canSee('risk:view') ? this.risks.stats(user, homeIds) : Promise.resolve(null),
      canSee('complaint:view') ? this.complaints.stats(user, homeIds) : Promise.resolve(null),
      this.policySummary(user, homeIds, query),
      this.workforceSummary(user, homeIds),
      this.operations.summary(user, homeIds),
    ]);
    const comparison = canSeeCompliance && homes.length > 1 ? await this.compare(user, homes, today) : [];

    return {
      generatedAt: new Date().toISOString(),
      scope: { label: this.label(homes, query), careHomeCount: homes.length },
      compliance,
      audits,
      actions,
      incidents,
      safeguarding,
      risks,
      complaints,
      operations,
      policies,
      workforce,
      tasks,
      upcomingReviews: upcoming,
      recentActivity: activity,
      homes: comparison,
      me: { id: user.id, displayName: user.name },
    };
  }

  /** Homes the user may see on a dashboard, optionally narrowed to a region or one home. */
  private async visibleHomes(user: RequestUser, query: DashboardQueryDto) {
    const scope = this.access.scope(user, 'dashboard:view');
    return this.prisma.careHome.findMany({
      where: {
        ...scopeToOrganisation(user.organisationId),
        operatingStatus: { not: 'CLOSED' },
        ...(scope.all ? {} : { id: { in: scope.homeIds } }),
        ...(query.regionId ? { regionId: query.regionId } : {}),
        ...(query.careHomeId ? { id: query.careHomeId } : {}),
      },
      select: { id: true, name: true, regionId: true, region: { select: { name: true } } },
      orderBy: { name: 'asc' },
    });
  }

  private async policySummary(user: RequestUser, homeIds: string[], query: DashboardQueryDto): Promise<DashboardPolicySummary | null> {
    const permitted = this.people.permittedHomes(user, 'document:view', homeIds);
    if (!permitted) return null;
    // People with no home are only part of the picture when the person sees everything and has not narrowed it.
    const includeWithoutHome = !query.careHomeId && !query.regionId && this.access.scope(user, 'document:view').all;
    const { total } = await this.people.acknowledgements(user, permitted, includeWithoutHome);
    return { total: total.total, acknowledged: total.acknowledged, outstanding: total.outstanding, overdue: total.overdue, completionPercent: total.total ? Math.round((total.acknowledged / total.total) * 100) : 100 };
  }

  private async workforceSummary(user: RequestUser, homeIds: string[]): Promise<DashboardWorkforceSummary | null> {
    const permitted = this.people.permittedHomes(user, 'workforce:view', homeIds);
    if (!permitted) return null;
    const { total } = await this.people.training(user, permitted);
    return {
      peopleCount: total.peopleCount,
      requiredCount: total.requiredCount,
      inDateCount: total.inDateCount,
      compliancePercent: total.requiredCount ? Math.round((total.inDateCount / total.requiredCount) * 100) : 100,
      expired: total.expired,
      expiring: total.expiring,
      missing: total.missing,
      peopleOutstanding: total.peopleOutstanding,
    };
  }

  private async taskSummary(user: RequestUser, today: Date, tomorrow: Date) {
    const mine = { organisationId: user.organisationId, assigneeId: user.id, status: { in: [...OPEN_TASK_STATUSES] } };
    const [open, dueToday, overdue] = await Promise.all([
      this.prisma.task.count({ where: mine }),
      this.prisma.task.count({ where: { ...mine, dueDate: { gte: today, lt: tomorrow } } }),
      this.prisma.task.count({ where: { ...mine, dueDate: { lt: today } } }),
    ]);
    return { open, dueToday, overdue };
  }

  private async complianceSummary(user: RequestUser, homeIds: string[], today: Date) {
    const score = await this.compliance.scoreFor(user, { careHomeIds: homeIds });
    const base = { ...(await this.compliance.assignmentWhere(user, {})), careHomeId: { in: homeIds } };
    const [overdueReviews, awaitingApproval] = await Promise.all([
      this.prisma.complianceAssignment.count({ where: { ...base, nextReviewDate: { lt: today }, status: { not: 'NOT_APPLICABLE' } } }),
      this.prisma.complianceAssignment.count({ where: { ...base, reviews: { some: { approvalStatus: 'PENDING' } } } }),
    ]);
    return { ...score, overdueReviews, awaitingApproval };
  }

  private async upcomingReviews(user: RequestUser, homeIds: string[], today: Date) {
    const where = { ...(await this.compliance.assignmentWhere(user, {})), careHomeId: { in: homeIds }, nextReviewDate: { not: null }, status: { not: 'NOT_APPLICABLE' as const } };
    const rows = await this.prisma.complianceAssignment.findMany({
      where,
      orderBy: { nextReviewDate: 'asc' },
      take: UPCOMING_LIMIT,
      include: { requirement: { select: { title: true } }, careHome: { select: { name: true } } },
    });
    return rows.map((row) => ({
      assignmentId: row.id,
      requirementTitle: row.requirement.title,
      careHomeName: row.careHome.name,
      nextReviewDate: row.nextReviewDate.toISOString(),
      isOverdue: row.nextReviewDate < today,
    }));
  }

  private async recentActivity(user: RequestUser, homeIds: string[]) {
    const canSee = this.access.scope(user, 'auditLog:view');
    if (!canSee.all && !canSee.homeIds.length) return [];
    const rows = await this.prisma.auditLog.findMany({
      where: {
        organisationId: user.organisationId,
        ...(canSee.all ? { OR: [{ careHomeId: null }, { careHomeId: { in: homeIds } }] } : { careHomeId: { in: homeIds.filter((id) => canSee.homeIds.includes(id)) } }),
        action: { not: { startsWith: 'auth.' } },
      },
      orderBy: { createdAt: 'desc' },
      take: ACTIVITY_LIMIT,
    });
    return rows.map((row) => ({ id: row.id, action: row.action, entityType: row.entityType, actorName: row.actorName, createdAt: row.createdAt.toISOString() }));
  }

  private async compare(user: RequestUser, homes: Array<{ id: string; name: string; region: { name: string } | null }>, today: Date): Promise<HomeComparisonRow[]> {
    const base = await this.compliance.assignmentWhere(user, {});
    const homeIds = homes.map((home) => home.id);
    const [statuses, overdue] = await Promise.all([
      this.prisma.complianceAssignment.groupBy({ by: ['careHomeId', 'status'], where: { ...base, careHomeId: { in: homeIds } }, _count: true }),
      this.prisma.complianceAssignment.groupBy({ by: ['careHomeId'], where: { ...base, careHomeId: { in: homeIds }, nextReviewDate: { lt: today }, status: { not: 'NOT_APPLICABLE' } }, _count: true }),
    ]);
    return homes
      .map((home) => {
        const counts = Object.fromEntries(statuses.filter((entry) => entry.careHomeId === home.id).map((entry) => [entry.status, entry._count]));
        const { score, applicable } = computeComplianceScore(counts);
        return {
          careHomeId: home.id,
          careHomeName: home.name,
          regionName: home.region?.name ?? null,
          score,
          applicable,
          overdueReviews: overdue.find((entry) => entry.careHomeId === home.id)?._count ?? 0,
        };
      })
      .sort((first, second) => first.score - second.score);
  }

  private label(homes: Array<{ name: string }>, query: DashboardQueryDto): string {
    if (query.careHomeId && homes[0]) return homes[0].name;
    if (homes.length === 1) return homes[0].name;
    return query.regionId ? 'Selected region' : 'All care homes';
  }
}
