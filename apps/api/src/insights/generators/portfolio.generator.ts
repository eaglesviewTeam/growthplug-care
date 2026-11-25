import { Injectable } from '@nestjs/common';
import { PrismaService } from '@growthplug-care/db';
import { type BenchmarkMetricKey } from '@growthplug-care/shared-types';
import { BenchmarkService } from '../benchmark.service';
import { BENCHMARK_METRIC_DEFINITIONS, HEALTH_DROP_ALERT } from '../constants/insight.constants';
import { benchmarkHomes, strengthsAndWeaknesses } from '../helpers/benchmark.helper';
import type { InsightCandidate } from '../interfaces/insight-candidate.interface';
import { THEME_TITLES, themeOf } from '../portfolio.service';
import { groupBy, reference } from './generator.helpers';

/** Cross-home benchmarking and portfolio intelligence, worked out from the stored snapshots and the other generators' output. */
@Injectable()
export class PortfolioGenerator {
  constructor(
    private readonly prisma: PrismaService,
    private readonly benchmarks: BenchmarkService,
  ) {}

  async generate(organisationId: string, others: InsightCandidate[]): Promise<{ benchmark: InsightCandidate[]; portfolio: InsightCandidate[] }> {
    const [current, homes] = await Promise.all([this.benchmarks.snapshots(organisationId), this.prisma.careHome.findMany({ where: { organisationId, deletedAt: null }, select: { id: true, name: true } })]);
    const names = new Map(homes.map((home) => [home.id, home.name]));
    const benchmark: InsightCandidate[] = [];
    const portfolio: InsightCandidate[] = [];

    if (current.length >= 3) {
      const rows = benchmarkHomes(current.map((snapshot) => ({ careHomeId: snapshot.careHomeId, metrics: snapshot.values })), (id) => names.get(id) ?? 'Care home', () => true);
      for (const row of rows) {
        const weak = row.metrics.filter((metric) => metric.standing === 'WEAKNESS');
        if (weak.length < 3) continue;
        const { weaknesses } = strengthsAndWeaknesses(row);
        benchmark.push({
          kind: 'BENCHMARK',
          sourceKey: `benchmark:behind-peers:${row.careHomeId}`,
          careHomeId: row.careHomeId,
          title: `${row.label} is in the weakest quarter on ${weak.length} measures`,
          summary: `Compared with your other homes this month: ${weaknesses.slice(0, 4).join('; ')}.`,
          severity: weak.length >= 5 ? 'HIGH' : 'MEDIUM',
          score: row.overallPercentile,
          recommendation: 'Start with the measure that is furthest behind, and ask a stronger home what they do differently.',
          evidence: { requiredPermission: 'dashboard:view', references: [reference('Benchmarks', row.careHomeId, 'Benchmarks', 'Benchmarks', '/insights/benchmarks/')], figures: { weakMeasures: weak.length, overallPercentile: row.overallPercentile ?? 0 } },
        });
      }
    }

    // Health dropping month on month.
    if (current.length) {
      const previous = new Map((await this.benchmarks.previousMonth(organisationId, current[0].periodStart)).map((snapshot) => [snapshot.careHomeId, snapshot]));
      for (const snapshot of current) {
        const before = previous.get(snapshot.careHomeId);
        if (snapshot.healthScore === null || !before || before.healthScore === null) continue;
        const drop = before.healthScore - snapshot.healthScore;
        if (drop < HEALTH_DROP_ALERT) continue;
        const weakest = snapshot.weakestArea ? BENCHMARK_METRIC_DEFINITIONS[snapshot.weakestArea as BenchmarkMetricKey]?.label : null;
        portfolio.push({
          kind: 'PORTFOLIO',
          sourceKey: `portfolio:health-drop:${snapshot.careHomeId}`,
          careHomeId: snapshot.careHomeId,
          title: `${names.get(snapshot.careHomeId) ?? 'A home'}’s health score fell ${drop} points`,
          summary: `From ${before.healthScore} to ${snapshot.healthScore} since last month${weakest ? `. Weakest area now: ${weakest.toLowerCase()}` : ''}.`,
          severity: drop >= 20 ? 'HIGH' : 'MEDIUM',
          score: drop,
          recommendation: 'Talk to the home manager about what changed this month, and look at the weakest area first.',
          evidence: { requiredPermission: 'dashboard:view', references: [reference('Portfolio', snapshot.careHomeId, 'Portfolio', 'Portfolio', '/insights/portfolio/')], figures: { before: before.healthScore, now: snapshot.healthScore } },
        });
      }
    }

    // The same theme in two or more homes. Counted from this run's other insights.
    const groups = groupBy(others.filter((candidate) => candidate.careHomeId && ['RISK_SIGNAL', 'WORKFLOW_RECOMMENDATION', 'PREDICTED_NON_COMPLIANCE'].includes(candidate.kind)), (candidate) => themeOf(candidate.sourceKey));
    for (const [theme, group] of groups) {
      const homeIds = [...new Set(group.map((candidate) => candidate.careHomeId as string))];
      if (homeIds.length < 2) continue;
      const worst = group.some((candidate) => candidate.severity === 'CRITICAL') ? 'CRITICAL' : group.some((candidate) => candidate.severity === 'HIGH') ? 'HIGH' : 'MEDIUM';
      portfolio.push({
        kind: 'PORTFOLIO',
        sourceKey: `portfolio:theme:${theme}`,
        careHomeId: null,
        title: `${THEME_TITLES[theme] ?? 'A pattern'} across ${homeIds.length} homes`,
        summary: `The same kind of insight has been raised at ${homeIds.length} homes at once, which points to a cause that is not local.`,
        severity: worst,
        score: homeIds.length,
        recommendation: 'Look for a shared cause (a policy, a supplier, a system, a training gap) and fix it once for the group.',
        evidence: { requiredPermission: 'dashboard:view', references: [reference('Portfolio', theme, 'Portfolio', 'Portfolio', '/insights/portfolio/')], figures: { homes: homeIds.length, insights: group.length } },
      });
    }
    return { benchmark, portfolio };
  }
}
