import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '@growthplug-care/db';
import {
  OPEN_INSIGHT_STATUSES,
  INSIGHT_STATUSES,
  hasPermission,
  type CorrectiveActionDetail,
  type InsightDetail,
  type InsightKind,
  type InsightStats,
  type InsightSummary,
  type Paginated,
  type RequestUser,
  type RiskDetail,
} from '@growthplug-care/shared-types';
import { AccessService } from '../access/access.service';
import { ActionsService } from '../actions/actions.service';
import { ActivityService } from '../activity/activity.service';
import { AuditService } from '../audit/audit.service';
import { Pagination } from '../common/dto/pagination.dto';
import { searchFilter } from '../common/helpers/organisation-scope.helper';
import { NotificationsService } from '../notifications/notifications.service';
import { RisksService } from '../risks/risks.service';
import { BenchmarkService } from './benchmark.service';
import { INSIGHT_ENTITY } from './constants/insight.constants';
import type { AcceptRiskDto, ConvertToActionDto, DismissInsightDto, ListInsightsDto } from './dto/insight.dto';
import { AuditRecommendationGenerator } from './generators/audit-recommendation.generator';
import { PortfolioGenerator } from './generators/portfolio.generator';
import { PredictiveGenerator } from './generators/predictive.generator';
import { RiskSignalGenerator } from './generators/risk-signal.generator';
import { WorkflowGenerator } from './generators/workflow.generator';
import { canSeeInsight, requiredPermissionOf, visibleInsightsWhere } from './helpers/evidence-access.helper';
import { planUpsert, selectResolved, shouldNotify } from './helpers/insight-lifecycle.helper';
import { INSIGHT_INCLUDE, readEvidence, toInsightDetail, toInsightSummary } from './helpers/insight.mapper';
import type { GeneratorResult, InsightCandidate } from './interfaces/insight-candidate.interface';

const LIVE: string[] = ['NEW', 'ACKNOWLEDGED', 'ACTIONED'];
const OPEN: string[] = [...OPEN_INSIGHT_STATUSES];

/** Reading insights, acting on them, and generating them. Insights are advice: nothing here changes another record unless a person asks. */
@Injectable()
export class InsightsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly access: AccessService,
    private readonly auditLog: AuditService,
    private readonly activity: ActivityService,
    private readonly notifications: NotificationsService,
    private readonly actions: ActionsService,
    private readonly risks: RisksService,
    private readonly benchmarks: BenchmarkService,
    private readonly predictive: PredictiveGenerator,
    private readonly riskSignals: RiskSignalGenerator,
    private readonly auditRecommendations: AuditRecommendationGenerator,
    private readonly workflow: WorkflowGenerator,
    private readonly portfolio: PortfolioGenerator,
  ) {}

  // ── reading ───────────────────────────────────────────────────────────────
  private visibleTo(user: RequestUser) {
    return { organisationId: user.organisationId, AND: [visibleInsightsWhere(user, (key) => this.access.scope(user, key))] };
  }

  async list(user: RequestUser, query: ListInsightsDto): Promise<Paginated<InsightSummary>> {
    const status = query.status === 'ALL' ? {} : query.status ? { status: this.assertStatus(query.status) } : { status: { in: OPEN as never[] } };
    const where = {
      ...this.visibleTo(user),
      ...status,
      ...(query.kind ? { kind: query.kind as never } : {}),
      ...(query.severity ? { severity: query.severity as never } : {}),
      ...(query.careHomeId ? { careHomeId: query.careHomeId } : {}),
      ...searchFilter(query.search, ['title', 'summary']),
    };
    const [rows, total] = await Promise.all([
      this.prisma.insight.findMany({ where, include: INSIGHT_INCLUDE, orderBy: [{ severity: 'desc' }, { generatedAt: 'desc' }], skip: query.skip, take: query.limit }),
      this.prisma.insight.count({ where }),
    ]);
    return Pagination.of(rows.map(toInsightSummary), total, query) as unknown as Paginated<InsightSummary>;
  }

  async get(user: RequestUser, id: string): Promise<InsightDetail> {
    const row = await this.requireVisible(user, id);
    const actedBy = row.actedById ? await this.prisma.user.findFirst({ where: { id: row.actedById }, select: { displayName: true } }) : null;
    const evidence = readEvidence(row.evidence);
    const open = OPEN.includes(row.status);
    const home = row.careHomeId;
    return toInsightDetail(row, {
      actionedByName: actedBy?.displayName ?? null,
      permissions: {
        canAcknowledge: open && row.status === 'NEW',
        canDismiss: open && hasPermission(user.access, 'insight:edit', home),
        canRaiseAction: !!home && ['NEW', 'ACKNOWLEDGED'].includes(row.status) && hasPermission(user.access, 'correctiveAction:create', home),
        canAddRisk: !!home && !!evidence.draftRisk && ['NEW', 'ACKNOWLEDGED'].includes(row.status) && hasPermission(user.access, 'risk:create', home),
      },
    });
  }

  async stats(user: RequestUser, homeIds: string[]): Promise<InsightStats> {
    const base = { ...this.visibleTo(user), OR: [{ careHomeId: { in: homeIds } }, { careHomeId: null }] };
    const open = { ...base, status: { in: OPEN as never[] } };
    const [newInsights, critical, high, predictedNonCompliance, riskSignals] = await Promise.all([
      this.prisma.insight.count({ where: { ...base, status: 'NEW' } }),
      this.prisma.insight.count({ where: { ...open, severity: 'CRITICAL' } }),
      this.prisma.insight.count({ where: { ...open, severity: 'HIGH' } }),
      this.prisma.insight.count({ where: { ...open, kind: 'PREDICTED_NON_COMPLIANCE' } }),
      this.prisma.insight.count({ where: { ...open, kind: 'RISK_SIGNAL' } }),
    ]);
    return { newInsights, critical, high, predictedNonCompliance, riskSignals };
  }

  /** Stats across every home the user may see, for the endpoint. */
  statsForUser(user: RequestUser): Promise<InsightStats> {
    const scope = this.access.scope(user, 'insight:view');
    return this.stats(user, scope.all ? user.access.allHomeIds : scope.homeIds);
  }

  // ── acting ────────────────────────────────────────────────────────────────
  async acknowledge(user: RequestUser, id: string): Promise<InsightDetail> {
    const row = await this.requireVisible(user, id);
    if (row.status !== 'NEW') throw new ConflictException('This insight has already been looked at.');
    await this.prisma.insight.update({ where: { id }, data: { status: 'ACKNOWLEDGED', actedById: user.id, actedAt: new Date() } });
    await this.activity.add(user, user.organisationId, INSIGHT_ENTITY, id, 'Acknowledged', 'STATUS_CHANGE');
    await this.auditLog.record(user, { action: 'insight.acknowledged', entityType: INSIGHT_ENTITY, entityId: id, careHomeId: row.careHomeId ?? undefined });
    return this.get(user, id);
  }

  async dismiss(user: RequestUser, id: string, dto: DismissInsightDto): Promise<InsightDetail> {
    const row = await this.requireVisible(user, id);
    this.access.assertHome(user, 'insight:edit', row.careHomeId);
    if (!OPEN.includes(row.status)) throw new ConflictException('Only an open insight can be dismissed.');
    await this.prisma.insight.update({ where: { id }, data: { status: 'DISMISSED', actedById: user.id, actedAt: new Date(), actionNotes: dto.reason.trim() } });
    await this.activity.add(user, user.organisationId, INSIGHT_ENTITY, id, `Dismissed: ${dto.reason.trim()}`, 'STATUS_CHANGE');
    await this.auditLog.record(user, { action: 'insight.dismissed', entityType: INSIGHT_ENTITY, entityId: id, careHomeId: row.careHomeId ?? undefined });
    return this.get(user, id);
  }

  /** Raises a corrective action from the insight's own suggestion, edited by the person. The insight is then marked actioned. */
  async convertToAction(user: RequestUser, id: string, dto: ConvertToActionDto): Promise<CorrectiveActionDetail> {
    const row = await this.requireVisible(user, id);
    if (!row.careHomeId) throw new BadRequestException('This insight covers the whole group. Raise the action from a home’s own page.');
    if (!['NEW', 'ACKNOWLEDGED'].includes(row.status)) throw new ConflictException('This insight is closed.');
    const draft = readEvidence(row.evidence).draftAction;
    const created = await this.actions.create(user, {
      careHomeId: row.careHomeId,
      title: (dto.title ?? draft?.title ?? `Follow up: ${row.title}`).slice(0, 160),
      description: dto.description ?? `${draft?.description ?? row.summary}\n\nFrom an insight generated by the system: ${row.recommendation ?? ''}`.trim(),
      sourceType: 'MANUAL',
      priority: draft?.priority ?? row.severity,
      ownerId: dto.ownerId,
      dueDate: dto.dueDate,
    });
    await this.markActioned(user, row, `Corrective action ${created.reference} raised`);
    return created;
  }

  /** Records the proposed risk in the risk register through the normal risk rules, after the person has reviewed it. */
  async acceptRisk(user: RequestUser, id: string, dto: AcceptRiskDto): Promise<RiskDetail> {
    const row = await this.requireVisible(user, id);
    const draft = readEvidence(row.evidence).draftRisk;
    if (!row.careHomeId || !draft) throw new BadRequestException('This insight does not propose a risk.');
    if (!['NEW', 'ACKNOWLEDGED'].includes(row.status)) throw new ConflictException('This insight is closed.');
    const created = await this.risks.create(user, {
      careHomeId: row.careHomeId,
      title: dto.title ?? draft.title,
      category: dto.category ?? draft.category,
      description: dto.description ?? draft.description,
      ownerId: dto.ownerId ?? user.id,
      likelihood: dto.likelihood ?? draft.likelihood,
      impact: dto.impact ?? draft.impact,
    } as never);
    await this.markActioned(user, row, `Added to the risk register as ${created.reference}`);
    return created;
  }

  async comments(user: RequestUser, id: string) {
    await this.requireVisible(user, id);
    return this.activity.list(user.organisationId, INSIGHT_ENTITY, id);
  }

  async addComment(user: RequestUser, id: string, body: string) {
    await this.requireVisible(user, id);
    await this.activity.add(user, user.organisationId, INSIGHT_ENTITY, id, body.trim());
    return this.activity.list(user.organisationId, INSIGHT_ENTITY, id);
  }

  async generateOnDemand(user: RequestUser) {
    const result = await this.generateAll(user.organisationId);
    await this.auditLog.record(user, { action: 'insight.generated', entityType: INSIGHT_ENTITY, metadata: { ...result } });
    return result;
  }

  // ── generating ────────────────────────────────────────────────────────────
  /**
   * Runs every generator for one organisation and brings the stored insights in line: new ones are created, existing
   * ones refreshed, conditions that have cleared are resolved. Safe to run again at any time. A generator that fails
   * leaves its existing insights untouched.
   */
  async generateAll(organisationId: string): Promise<{ created: number; updated: number; resolved: number }> {
    try {
      await this.benchmarks.refresh(organisationId);
    } catch {
      // Benchmarks are optional input to the portfolio generator; the rest can still run.
    }
    const results: GeneratorResult[] = [];
    const attempt = async (kind: InsightKind, run: () => Promise<InsightCandidate[]>) => {
      try {
        results.push({ kind, candidates: await run() });
      } catch {
        // Leave this kind's existing insights as they are.
      }
    };
    await Promise.all([
      attempt('PREDICTED_NON_COMPLIANCE', () => this.predictive.generate(organisationId)),
      attempt('RISK_SIGNAL', () => this.riskSignals.generate(organisationId)),
      attempt('AUDIT_RECOMMENDATION', () => this.auditRecommendations.generate(organisationId)),
      attempt('WORKFLOW_RECOMMENDATION', () => this.workflow.generate(organisationId)),
    ]);
    try {
      const portfolio = await this.portfolio.generate(organisationId, results.flatMap((result) => result.candidates));
      results.push({ kind: 'BENCHMARK', candidates: portfolio.benchmark }, { kind: 'PORTFOLIO', candidates: portfolio.portfolio });
    } catch {
      // As above.
    }

    const candidates = results.flatMap((result) => result.candidates);
    const generatedKinds = new Set(results.map((result) => result.kind));
    const existing = await this.prisma.insight.findMany({ where: { organisationId, sourceKey: { in: candidates.map((candidate) => candidate.sourceKey) } } });
    const existingByKey = new Map(existing.map((row) => [row.sourceKey, row]));
    let created = 0;
    let updated = 0;
    const toNotify: Array<{ id: string; candidate: InsightCandidate }> = [];

    for (const candidate of candidates) {
      const stored = existingByKey.get(candidate.sourceKey);
      const plan = planUpsert(stored ? { status: stored.status as never, severity: stored.severity as never } : null, candidate.severity);
      const data = { title: candidate.title, summary: candidate.summary, severity: candidate.severity as never, score: candidate.score, recommendation: candidate.recommendation, evidence: candidate.evidence as never, careHomeId: candidate.careHomeId };
      if (plan === 'CREATE') {
        const row = await this.prisma.insight.create({ data: { organisationId, kind: candidate.kind as never, sourceKey: candidate.sourceKey, ...data } });
        created++;
        if (shouldNotify(plan, candidate.severity)) toNotify.push({ id: row.id, candidate });
      } else if (plan === 'REFRESH' && stored) {
        await this.prisma.insight.update({ where: { id: stored.id }, data });
        updated++;
      } else if (plan === 'REOPEN' && stored) {
        await this.prisma.insight.update({ where: { id: stored.id }, data: { ...data, status: 'NEW', generatedAt: new Date(), actedById: null, actedAt: null, actionNotes: null } });
        updated++;
        if (shouldNotify(plan, candidate.severity)) toNotify.push({ id: stored.id, candidate });
      }
    }

    const live = await this.prisma.insight.findMany({ where: { organisationId, status: { in: LIVE as never[] } }, select: { id: true, kind: true, sourceKey: true, status: true } });
    const resolveIds = selectResolved(live.map((row) => ({ ...row, kind: row.kind as InsightKind, status: row.status as never })), new Set(candidates.map((candidate) => candidate.sourceKey)), generatedKinds);
    if (resolveIds.length) await this.prisma.insight.updateMany({ where: { id: { in: resolveIds } }, data: { status: 'RESOLVED' } });

    for (const entry of toNotify) await this.notifyCritical(organisationId, entry.id, entry.candidate);
    return { created, updated, resolved: resolveIds.length };
  }

  /** One generic message per critical insight, to people who may read it. It names nothing. */
  private async notifyCritical(organisationId: string, insightId: string, candidate: InsightCandidate): Promise<void> {
    const required = requiredPermissionOf(candidate.evidence);
    if (!required) return;
    const homeIds = candidate.careHomeId ? [candidate.careHomeId] : [];
    const recipients = new Set<string>();
    for (const homeId of homeIds) {
      const [homeManagers, viewers] = await Promise.all([
        this.prisma.careHome.findFirst({ where: { id: homeId, organisationId }, select: { homeManagerId: true } }),
        this.access.usersWithPermission(organisationId, 'insight:view', homeId),
      ]);
      const candidates = [...viewers, ...(homeManagers?.homeManagerId ? [homeManagers.homeManagerId] : [])];
      for (const userId of candidates) {
        const access = await this.access.resolve(userId, organisationId);
        if (canSeeInsight({ access }, { careHomeId: homeId }, required) && hasPermission(access, 'insight:view', homeId)) recipients.add(userId);
      }
    }
    await this.notifications.notify(organisationId, [...recipients], { type: 'insight.critical', title: 'A critical insight needs your attention', link: `/insights/detail/?id=${insightId}` });
  }

  // ── helpers ───────────────────────────────────────────────────────────────
  private async requireVisible(user: RequestUser, id: string) {
    const row = await this.prisma.insight.findFirst({ where: { ...this.visibleTo(user), id }, include: INSIGHT_INCLUDE });
    if (!row) throw new NotFoundException('Insight not found.');
    return row;
  }

  private assertStatus(value: string) {
    if (!(INSIGHT_STATUSES as readonly string[]).includes(value)) throw new BadRequestException(`Unknown status "${value}".`);
    return value as never;
  }

  private async markActioned(user: RequestUser, row: { id: string; careHomeId: string | null }, note: string): Promise<void> {
    await this.prisma.insight.update({ where: { id: row.id }, data: { status: 'ACTIONED', actedById: user.id, actedAt: new Date(), actionNotes: note } });
    await this.activity.add(user, user.organisationId, INSIGHT_ENTITY, row.id, note, 'STATUS_CHANGE');
    await this.auditLog.record(user, { action: 'insight.actioned', entityType: INSIGHT_ENTITY, entityId: row.id, careHomeId: row.careHomeId ?? undefined, metadata: { note } });
  }
}
