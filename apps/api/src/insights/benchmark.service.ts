import { ForbiddenException, Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '@growthplug-care/db';
import { BENCHMARK_METRICS, type BenchmarkHomeRow, type BenchmarkMetrics, type BenchmarkResponse, type RequestUser } from '@growthplug-care/shared-types';
import { AccessService } from '../access/access.service';
import { AuditService } from '../audit/audit.service';
import { BenchmarkMetricsService } from './benchmark-metrics.service';
import { MIN_PEERS_FOR_BENCHMARK } from './constants/insight.constants';
import { monthWindow } from './helpers/bed-days.helper';
import { anonymousLabel, benchmarkHomes, competitionRanks, strengthsAndWeaknesses } from './helpers/benchmark.helper';
import { healthScore } from './helpers/health-score.helper';
import type { BenchmarkQueryDto } from './dto/insight.dto';

export interface StoredSnapshot {
  careHomeId: string;
  periodStart: Date;
  periodEnd: Date;
  values: BenchmarkMetrics;
  healthScore: number | null;
  weakestArea: string | null;
}

/** Monthly benchmark snapshots per home, and reading them back with each viewer's visibility applied. */
@Injectable()
export class BenchmarkService {
  private readonly logger = new Logger(BenchmarkService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly access: AccessService,
    private readonly auditLog: AuditService,
    private readonly metrics: BenchmarkMetricsService,
  ) {}

  /** Measures every open home for the current month and stores it, replacing the earlier figures for that month. */
  async refresh(organisationId: string, now = new Date()): Promise<number> {
    const homes = await this.prisma.careHome.findMany({ where: { organisationId, deletedAt: null, operatingStatus: { not: 'CLOSED' } }, select: { id: true } });
    if (!homes.length) return 0;
    const { start, end } = monthWindow(now, now);
    const values = await this.metrics.compute(organisationId, homes.map((home) => home.id), start, end);
    const scored = homes.map((home) => ({ id: home.id, values: values.get(home.id) as BenchmarkMetrics, health: healthScore(values.get(home.id) as BenchmarkMetrics) }));
    const ranks = competitionRanks(scored.map((entry) => entry.health?.score ?? null));
    for (const [index, entry] of scored.entries()) {
      const payload = { values: entry.values, healthScore: entry.health?.score ?? null, weakestArea: entry.health?.weakestArea ?? null } as never;
      await this.prisma.benchmarkSnapshot.upsert({
        where: { organisationId_careHomeId_periodStart: { organisationId, careHomeId: entry.id, periodStart: start } },
        create: { organisationId, careHomeId: entry.id, periodStart: start, periodEnd: end, metrics: payload, rank: ranks[index], peerCount: homes.length },
        update: { periodEnd: end, metrics: payload, rank: ranks[index], peerCount: homes.length },
      });
    }
    return scored.length;
  }

  async refreshOnDemand(user: RequestUser): Promise<{ snapshots: number }> {
    const snapshots = await this.refresh(user.organisationId);
    await this.auditLog.record(user, { action: 'insight.benchmarks_refreshed', entityType: 'BenchmarkSnapshot', metadata: { snapshots } });
    return { snapshots };
  }

  /** Every home's stored snapshot for one month, or for the latest month that has any. */
  async snapshots(organisationId: string, period?: string): Promise<StoredSnapshot[]> {
    let periodStart: Date | null = period ? new Date(`${period}-01T00:00:00Z`) : null;
    if (!periodStart) {
      const latest = await this.prisma.benchmarkSnapshot.findFirst({ where: { organisationId }, orderBy: { periodStart: 'desc' }, select: { periodStart: true } });
      periodStart = latest?.periodStart ?? null;
    }
    if (!periodStart) return [];
    const rows = await this.prisma.benchmarkSnapshot.findMany({ where: { organisationId, periodStart }, orderBy: { careHomeId: 'asc' } });
    return rows.map((row) => this.toStored(row));
  }

  async previousMonth(organisationId: string, periodStart: Date): Promise<StoredSnapshot[]> {
    const previous = new Date(Date.UTC(periodStart.getUTCFullYear(), periodStart.getUTCMonth() - 1, 1));
    const rows = await this.prisma.benchmarkSnapshot.findMany({ where: { organisationId, periodStart: previous } });
    return rows.map((row) => this.toStored(row));
  }

  /**
   * The viewer's benchmark view. Peers are every home with a snapshot, so a home's standing is real; but a viewer sees
   * names and ids only for homes they hold dashboard access to, and the others appear as "Home A", "Home B".
   */
  async query(user: RequestUser, query: BenchmarkQueryDto): Promise<BenchmarkResponse> {
    const scope = this.access.scope(user, 'dashboard:view');
    if (!scope.all && !scope.homeIds.length) throw new ForbiddenException('You need dashboard access to compare homes.');
    const snapshots = await this.snapshots(user.organisationId, query.period);
    if (!snapshots.length) return { periodStart: new Date().toISOString(), periodEnd: new Date().toISOString(), peerCount: 0, metric: null, homes: [], strengths: [], weaknesses: [] };
    const visible = (careHomeId: string) => scope.all || scope.homeIds.includes(careHomeId);
    if (query.careHomeId && !visible(query.careHomeId)) throw new ForbiddenException('You do not have access to this care home.');

    const names = new Map((await this.prisma.careHome.findMany({ where: { organisationId: user.organisationId, id: { in: snapshots.map((snapshot) => snapshot.careHomeId) } }, select: { id: true, name: true } })).map((home) => [home.id, home.name]));
    const anonymous = snapshots.filter((snapshot) => !visible(snapshot.careHomeId)).map((snapshot) => snapshot.careHomeId);
    const label = (careHomeId: string) => (visible(careHomeId) ? names.get(careHomeId) ?? 'Care home' : anonymousLabel(anonymous.indexOf(careHomeId)));
    const rows = benchmarkHomes(snapshots.map((snapshot) => ({ careHomeId: snapshot.careHomeId, metrics: snapshot.values })), label, visible);
    // Homes outside the viewer's scope lose their real id as well as their name.
    const hidden = rows.map((row): BenchmarkHomeRow => (row.isOwnHome ? row : { ...row, careHomeId: `peer-${anonymous.indexOf(row.careHomeId) + 1}` }));
    const own = hidden.filter((row) => row.isOwnHome && (!query.careHomeId || rows.find((original) => original.careHomeId === query.careHomeId)?.label === row.label));
    const metric = query.metric ? (BENCHMARK_METRICS.find((key) => key === query.metric) ?? null) : null;

    let shown = query.careHomeId ? own : hidden;
    if (metric) {
      shown = [...shown]
        .map((row) => ({ ...row, metrics: row.metrics.filter((entry) => entry.key === metric) }))
        .sort((a, b) => (b.metrics[0]?.percentile ?? -1) - (a.metrics[0]?.percentile ?? -1));
    }
    const strengths: string[] = [];
    const weaknesses: string[] = [];
    for (const row of own) {
      const found = strengthsAndWeaknesses(row);
      const prefix = own.length > 1 ? `${row.label}: ` : '';
      strengths.push(...found.strengths.map((text) => `${prefix}${text}`));
      weaknesses.push(...found.weaknesses.map((text) => `${prefix}${text}`));
    }
    return { periodStart: snapshots[0].periodStart.toISOString(), periodEnd: snapshots[0].periodEnd.toISOString(), peerCount: snapshots.length, metric, homes: shown, strengths, weaknesses };
  }

  private toStored(row: { careHomeId: string | null; periodStart: Date; periodEnd: Date; metrics: unknown }): StoredSnapshot {
    const payload = (row.metrics ?? {}) as { values?: BenchmarkMetrics; healthScore?: number | null; weakestArea?: string | null };
    const empty = Object.fromEntries(BENCHMARK_METRICS.map((key) => [key, null])) as BenchmarkMetrics;
    return { careHomeId: row.careHomeId as string, periodStart: row.periodStart, periodEnd: row.periodEnd, values: { ...empty, ...(payload.values ?? {}) }, healthScore: payload.healthScore ?? null, weakestArea: payload.weakestArea ?? null };
  }

  hasEnoughPeers(count: number): boolean {
    return count >= MIN_PEERS_FOR_BENCHMARK;
  }
}
