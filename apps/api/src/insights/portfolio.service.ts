import { ForbiddenException, Injectable } from '@nestjs/common';
import { PrismaService } from '@growthplug-care/db';
import { BENCHMARK_METRIC_DEFINITIONS } from './constants/insight.constants';
import { type BenchmarkMetricKey, type PortfolioIssue, type PortfolioResponse, type RequestUser } from '@growthplug-care/shared-types';
import { AccessService } from '../access/access.service';
import { SEVERITY_ORDER } from './constants/insight.constants';
import { BenchmarkService } from './benchmark.service';
import { competitionRanks } from './helpers/benchmark.helper';
import { visibleInsightsWhere } from './helpers/evidence-access.helper';

/** Which stored insights count as the same issue across homes: the key up to its second colon. */
export const themeOf = (sourceKey: string): string => sourceKey.split(':').slice(0, 2).join(':');

export const THEME_TITLES: Record<string, string> = {
  'signal:incident-cluster': 'Incidents of the same kind are rising',
  'signal:safeguarding-count': 'Safeguarding concerns are rising',
  'signal:audit-failure': 'The same audit questions keep failing',
  'signal:complaint-rise': 'Complaints of the same kind are rising',
  'signal:training-lapsed': 'Mandatory training has run out',
  'signal:maintenance-backlog': 'Urgent maintenance is overdue',
  'signal:kitchen-temperature': 'Kitchen temperature checks are failing',
  'signal:cleaning-failures': 'Cleaning checks are failing',
  'signal:ipc-outbreak': 'Infection outbreaks are active',
  'workflow:stuck-approvals': 'Submitted work is waiting too long for approval',
  'workflow:recurring-overdue': 'Work keeps going overdue',
  'workflow:task-churn': 'Tasks keep being reassigned',
  'workflow:owner-backlog': 'People are carrying large backlogs',
  'predict:compliance': 'Compliance requirements are likely to be missed',
  'predict:action': 'Actions may miss their due dates',
  'predict:audit': 'Audits may not finish on time',
};

/** Group-level view: homes ranked by health, month-on-month movement, and issues that appear in more than one home. */
@Injectable()
export class PortfolioService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly access: AccessService,
    private readonly benchmarks: BenchmarkService,
  ) {}

  async get(user: RequestUser): Promise<PortfolioResponse> {
    const scope = this.access.scope(user, 'dashboard:view');
    const homeIds = scope.all ? user.access.allHomeIds : scope.homeIds;
    if (homeIds.length < 2) throw new ForbiddenException('The portfolio view is for people who oversee more than one home.');

    const current = (await this.benchmarks.snapshots(user.organisationId)).filter((snapshot) => homeIds.includes(snapshot.careHomeId));
    const previous = current.length ? await this.benchmarks.previousMonth(user.organisationId, current[0].periodStart) : [];
    const previousByHome = new Map(previous.map((snapshot) => [snapshot.careHomeId, snapshot.healthScore]));
    const names = new Map((await this.prisma.careHome.findMany({ where: { organisationId: user.organisationId, id: { in: homeIds } }, select: { id: true, name: true } })).map((home) => [home.id, home.name]));

    const scored = current.filter((snapshot) => snapshot.healthScore !== null);
    const ranks = competitionRanks(scored.map((snapshot) => snapshot.healthScore));
    const homes = scored
      .map((snapshot, index) => {
        const before = previousByHome.get(snapshot.careHomeId) ?? null;
        const weakest = snapshot.weakestArea ? BENCHMARK_METRIC_DEFINITIONS[snapshot.weakestArea as BenchmarkMetricKey]?.label ?? null : null;
        return { careHomeId: snapshot.careHomeId, careHomeName: names.get(snapshot.careHomeId) ?? 'Care home', healthScore: snapshot.healthScore as number, previousHealthScore: before, movement: before === null ? null : (snapshot.healthScore as number) - before, rank: ranks[index] as number, weakestArea: weakest };
      })
      .sort((a, b) => a.rank - b.rank);

    const movements = homes.map((home) => home.movement).filter((value): value is number => value !== null);
    return {
      generatedAt: new Date().toISOString(),
      homes,
      emergingIssues: await this.emergingIssues(user),
      averageHealthScore: homes.length ? Math.round(homes.reduce((sum, home) => sum + home.healthScore, 0) / homes.length) : 0,
      averageMovement: movements.length ? Math.round((movements.reduce((sum, value) => sum + value, 0) / movements.length) * 10) / 10 : null,
    };
  }

  /** Open insights the viewer can see, grouped by theme; a theme seen in two or more homes is an emerging issue. Top five. */
  private async emergingIssues(user: RequestUser): Promise<PortfolioIssue[]> {
    const rows = await this.prisma.insight.findMany({
      where: { organisationId: user.organisationId, status: { in: ['NEW', 'ACKNOWLEDGED'] }, careHomeId: { not: null }, AND: [visibleInsightsWhere(user, (key) => this.access.scope(user, key))] },
      select: { sourceKey: true, careHomeId: true, severity: true, kind: true },
      take: 5000,
    });
    const themes = new Map<string, { homes: Set<string>; severity: PortfolioIssue['severity'] }>();
    for (const row of rows) {
      if (row.kind === 'PORTFOLIO' || row.kind === 'BENCHMARK' || row.kind === 'AUDIT_RECOMMENDATION') continue;
      const theme = themeOf(row.sourceKey);
      const entry = themes.get(theme) ?? { homes: new Set<string>(), severity: 'LOW' as PortfolioIssue['severity'] };
      entry.homes.add(row.careHomeId as string);
      if (SEVERITY_ORDER[row.severity as PortfolioIssue['severity']] > SEVERITY_ORDER[entry.severity]) entry.severity = row.severity as PortfolioIssue['severity'];
      themes.set(theme, entry);
    }
    const portfolioRows = await this.prisma.insight.findMany({ where: { organisationId: user.organisationId, kind: 'PORTFOLIO', status: { in: ['NEW', 'ACKNOWLEDGED'] }, sourceKey: { startsWith: 'portfolio:theme:' } }, select: { id: true, sourceKey: true } });
    const insightByTheme = new Map(portfolioRows.map((row) => [row.sourceKey.replace('portfolio:theme:', ''), row.id]));
    return [...themes.entries()]
      .filter(([, entry]) => entry.homes.size >= 2)
      .sort((a, b) => b[1].homes.size - a[1].homes.size || SEVERITY_ORDER[b[1].severity] - SEVERITY_ORDER[a[1].severity])
      .slice(0, 5)
      .map(([theme, entry]) => ({ title: THEME_TITLES[theme] ?? 'A pattern across homes', summary: `Seen at ${entry.homes.size} of your homes.`, severity: entry.severity, homeCount: entry.homes.size, insightId: insightByTheme.get(theme) ?? null }));
  }
}
