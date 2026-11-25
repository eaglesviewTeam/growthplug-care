import { ForbiddenException, Injectable } from '@nestjs/common';
import { PrismaService } from '@growthplug-care/db';
import { DEFAULT_RISK_SCORING_MODEL, WORKABLE_ACTION_STATUSES, type GroupDashboard, type GroupSections, type RequestUser } from '@growthplug-care/shared-types';
import { startOfUtcDay } from '@growthplug-care/shared-utils';
import { AccessService } from '../access/access.service';
import { scopeToOrganisation } from '../common/helpers/organisation-scope.helper';
import { DashboardPeopleService } from './dashboard-people.service';
import { GroupDashboardQueryDto } from './dto/group-dashboard.dto';
import { GroupInsightsService } from './group-insights.service';
import { monthWindows, resolvePeriod } from './helpers/month.helper';
import { aggregateRegions, buildComparisonRow, rankRows } from './helpers/performance.helper';
import type { HomeFigures } from './interfaces/group-dashboard.interface';

type PermissionKey = 'compliance:view' | 'correctiveAction:view' | 'incident:view' | 'risk:view' | 'complaint:view' | 'workforce:view' | 'document:view' | 'audit:view';

/** Compares homes and regions and builds the trends. Every figure is limited to the homes the person may see for that module. */
@Injectable()
export class GroupDashboardService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly access: AccessService,
    private readonly people: DashboardPeopleService,
    private readonly insights: GroupInsightsService,
  ) {}

  async overview(user: RequestUser, query: GroupDashboardQueryDto): Promise<GroupDashboard> {
    const today = startOfUtcDay();
    const period = resolvePeriod(query.from, query.to, new Date());
    const windows = monthWindows(period.from, period.to);
    const allHomes = await this.visibleHomes(user, query);
    if (allHomes.length < 2) {
      throw new ForbiddenException('The group dashboard needs access to more than one care home.');
    }
    const homeIds = allHomes.map((home) => home.id);
    const permitted = (key: PermissionKey): string[] | null => {
      const scope = this.access.scope(user, key);
      const allowed = scope.all ? homeIds : homeIds.filter((id) => scope.homeIds.includes(id));
      return allowed.length ? allowed : null;
    };
    const homesFor = (ids: string[] | null) => (ids ? allHomes.filter((home) => ids.includes(home.id)) : null);
    const grant = {
      compliance: permitted('compliance:view'),
      actions: permitted('correctiveAction:view'),
      incidents: permitted('incident:view'),
      risks: permitted('risk:view'),
      complaints: permitted('complaint:view'),
      workforce: this.people.permittedHomes(user, 'workforce:view', homeIds),
      policies: this.people.permittedHomes(user, 'document:view', homeIds),
      audits: permitted('audit:view'),
    };
    const sections: GroupSections = Object.fromEntries(Object.entries(grant).map(([key, value]) => [key, value !== null])) as unknown as GroupSections;

    const [complianceCounts, overdueActions, incidents, risks, complaints, training, acknowledgements] = await Promise.all([
      grant.compliance ? this.complianceCounts(user, grant.compliance) : null,
      grant.actions ? this.countByHome('correctiveAction', user, grant.actions, { status: { in: WORKABLE_ACTION_STATUSES }, dueDate: { lt: today } }) : null,
      grant.incidents ? this.countByHome('incident', user, grant.incidents, { status: { not: 'CLOSED' } }) : null,
      grant.risks ? this.highRisks(user, grant.risks) : null,
      grant.complaints ? this.countByHome('complaint', user, grant.complaints, { status: { notIn: ['RESOLVED', 'CLOSED'] } }) : null,
      grant.workforce ? this.people.training(user, grant.workforce) : null,
      grant.policies ? this.people.acknowledgements(user, grant.policies, false) : null,
    ]);

    const figures: HomeFigures[] = allHomes.map((home) => {
      const counts = complianceCounts?.get(home.id);
      const trainingFigures = training?.byHome.get(home.id);
      const acknowledgementFigures = acknowledgements?.byHome.get(home.id);
      return {
        id: home.id,
        name: home.name,
        regionId: home.regionId,
        regionName: home.regionName,
        complianceCompliant: counts?.compliant ?? 0,
        complianceApplicable: counts?.applicable ?? 0,
        overdueActions: overdueActions ? (overdueActions.get(home.id) ?? 0) : null,
        openIncidents: incidents ? (incidents.get(home.id) ?? 0) : null,
        highAndCriticalRisks: risks ? (risks.get(home.id) ?? 0) : null,
        openComplaints: complaints ? (complaints.get(home.id) ?? 0) : null,
        trainingRequired: trainingFigures?.requiredCount ?? 0,
        trainingInDate: trainingFigures?.inDateCount ?? 0,
        hasWorkforce: !!grant.workforce?.includes(home.id),
        acknowledgementsTotal: acknowledgementFigures?.total ?? 0,
        acknowledgementsDone: acknowledgementFigures?.acknowledged ?? 0,
        hasPolicies: !!grant.policies?.includes(home.id),
        hasCompliance: !!grant.compliance?.includes(home.id),
      };
    });

    const [complianceTrend, recurringFailures, overdueAgeing, incidentsAndComplaints, improvement] = await Promise.all([
      grant.compliance ? this.insights.complianceTrend(user, homesFor(grant.compliance) ?? [], windows) : null,
      grant.audits ? this.insights.recurringFailures(user, homesFor(grant.audits) ?? [], period.from, period.to) : null,
      grant.actions ? this.insights.overdueActions(user, homesFor(grant.actions) ?? []) : null,
      this.insights.incidentsAndComplaints(user, grant.incidents, grant.complaints, windows, period.from, period.to),
      grant.actions ? this.insights.improvement(user, grant.actions, windows, period.from, period.to) : null,
    ]);

    const regions = new Set(allHomes.map((home) => home.regionId ?? 'none'));
    return {
      generatedAt: new Date().toISOString(),
      scope: { label: this.label(allHomes, query), careHomeCount: allHomes.length, regionCount: regions.size },
      period: { from: period.from.toISOString().slice(0, 10), to: period.to.toISOString().slice(0, 10) },
      sections,
      homes: rankRows(figures.map((entry) => buildComparisonRow(entry))),
      regions: rankRows(aggregateRegions(figures)),
      complianceTrend,
      recurringFailures,
      overdueActions: overdueAgeing,
      incidentsAndComplaints,
      improvement,
    };
  }

  private async visibleHomes(user: RequestUser, query: GroupDashboardQueryDto) {
    const scope = this.access.scope(user, 'dashboard:view');
    const rows = await this.prisma.careHome.findMany({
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
    return rows.map((row) => ({ id: row.id, name: row.name, regionId: row.regionId, regionName: row.region?.name ?? null }));
  }

  private async complianceCounts(user: RequestUser, homeIds: string[]): Promise<Map<string, { compliant: number; applicable: number }>> {
    const groups = await this.prisma.complianceAssignment.groupBy({ by: ['careHomeId', 'status'], where: scopeToOrganisation(user.organisationId, { careHomeId: { in: homeIds } }), _count: true });
    const result = new Map<string, { compliant: number; applicable: number }>();
    for (const group of groups) {
      if (group.status === 'NOT_APPLICABLE') continue;
      const entry = result.get(group.careHomeId) ?? { compliant: 0, applicable: 0 };
      entry.applicable += group._count;
      if (group.status === 'COMPLIANT') entry.compliant += group._count;
      result.set(group.careHomeId, entry);
    }
    return result;
  }

  /** Counts rows of a home-owned model per home. */
  private async countByHome(model: 'correctiveAction' | 'incident' | 'complaint', user: RequestUser, homeIds: string[], filter: Record<string, unknown>): Promise<Map<string, number>> {
    const delegate = this.prisma[model] as unknown as { groupBy(args: object): Promise<Array<{ careHomeId: string; _count: number }>> };
    const groups = await delegate.groupBy({ by: ['careHomeId'], where: scopeToOrganisation(user.organisationId, { ...filter, careHomeId: { in: homeIds } }), _count: true });
    return new Map(groups.map((group) => [group.careHomeId, group._count]));
  }

  /** Open risks whose residual score is above the medium band limit, which is where "high" begins. */
  private async highRisks(user: RequestUser, homeIds: string[]): Promise<Map<string, number>> {
    const model = await this.prisma.riskScoringModel.findFirst({ where: { organisationId: user.organisationId }, select: { bandThresholds: true } });
    const medium = (model?.bandThresholds as { medium?: number } | null)?.medium ?? DEFAULT_RISK_SCORING_MODEL.bandThresholds.medium;
    const groups = await this.prisma.risk.groupBy({ by: ['careHomeId'], where: scopeToOrganisation(user.organisationId, { careHomeId: { in: homeIds }, status: { in: ['OPEN', 'MITIGATING'] }, residualScore: { gt: medium } }), _count: true });
    return new Map(groups.map((group) => [group.careHomeId, group._count]));
  }

  private label(homes: Array<{ name: string }>, query: GroupDashboardQueryDto): string {
    if (query.careHomeId && homes[0]) return homes[0].name;
    return query.regionId ? 'Selected region' : 'All care homes';
  }
}
