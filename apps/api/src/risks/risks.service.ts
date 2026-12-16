import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '@growthplug-care/db';
import { startOfUtcDay } from '@growthplug-care/shared-utils';
import {
  REVIEW_DAYS_BY_BAND,
  hasPermission,
  inherentRiskScore,
  nextRiskReviewDate,
  residualRiskScore,
  riskBandFor,
  validateRiskRating,
  type ControlEffectiveness,
  type LinkedActionView,
  type Paginated,
  type RequestUser,
  type RiskDetail,
  type RiskScoringModelInput,
  type RiskStats,
  type RiskSummary,
} from '@growthplug-care/shared-types';
import { AccessService } from '../access/access.service';
import { ActivityService } from '../activity/activity.service';
import { AuditService } from '../audit/audit.service';
import { Pagination } from '../common/dto/pagination.dto';
import { CreatorHelper } from '../common/helpers/creator.helper';
import { scopeToOrganisation } from '../common/helpers/organisation-scope.helper';
import { NotificationsService } from '../notifications/notifications.service';
import { ReferenceService } from '../reference/reference.service';
import { ACTIVE_RISK_STATUSES, RISK_ENTITY, RISK_REFERENCE_PREFIX, REVIEWED_RISK_STATUSES } from './constants/risk.constants';
import type { CreateRiskDto, ListRisksDto, UpdateRiskDto } from './dto/risk.dto';
import { riskListFilter } from './helpers/risk-filters.helper';
import { RISK_SUMMARY_INCLUDE, isReviewOverdue, toRiskSummary } from './helpers/risk.mapper';
import { RiskScoringModelService } from './risk-scoring-model.service';
import { RiskCategoriesService } from './risk-categories.service';
import { diffChanges } from '../audit/helpers/change-diff.helper';

/** The risk register: listing, reading, creating and editing risks. */
@Injectable()
export class RisksService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly access: AccessService,
    private readonly auditLog: AuditService,
    private readonly references: ReferenceService,
    private readonly notifications: NotificationsService,
    private readonly activity: ActivityService,
    private readonly scoringModel: RiskScoringModelService,
    private readonly categories: RiskCategoriesService,
  ) {}

  // ── reading ───────────────────────────────────────────────────────────────
  async list(user: RequestUser, query: ListRisksDto): Promise<Paginated<RiskSummary>> {
    const today = startOfUtcDay();
    const model = await this.scoringModel.current(user.organisationId);
    const where = { ...this.visibleTo(user), ...riskListFilter(query, user.id, model, today) };
    const [rows, total] = await Promise.all([
      this.prisma.risk.findMany({ where, include: RISK_SUMMARY_INCLUDE, orderBy: [{ residualScore: 'desc' }, { reviewDate: 'asc' }], skip: query.skip, take: query.limit }),
      this.prisma.risk.count({ where }),
    ]);
    return Pagination.of(rows.map((row) => toRiskSummary(row, model, today)), total, query) as unknown as Paginated<RiskSummary>;
  }

  async get(user: RequestUser, id: string): Promise<RiskDetail> {
    const today = startOfUtcDay();
    const model = await this.scoringModel.current(user.organisationId);
    const row = await this.prisma.risk.findFirst({ where: { ...this.visibleTo(user), id }, include: { ...RISK_SUMMARY_INCLUDE, actionOwner: { select: { displayName: true } } } });
    if (!row) throw new NotFoundException('Risk not found.');
    // Actions raised from the risk, and any existing action someone has linked to it.
    const actions = await this.prisma.correctiveAction.findMany({ where: { organisationId: user.organisationId, OR: [{ sourceType: 'RISK', sourceId: id }, { riskId: id }] }, select: { id: true, reference: true, title: true, status: true }, orderBy: { createdAt: 'asc' } });
    const closed = row.status === 'CLOSED';
    return {
      ...toRiskSummary(row, model, today),
      description: row.description,
      identifiedAt: row.identifiedAt.toISOString(),
      existingControls: row.existingControls,
      mitigationPlan: row.mitigationPlan,
      actionOwnerId: row.actionOwnerId,
      actionOwnerName: row.actionOwner?.displayName ?? null,
      closedAt: row.closedAt?.toISOString() ?? null,
      createdAt: row.createdAt.toISOString(),
      linkedActions: actions.map((action): LinkedActionView => ({ id: action.id, reference: action.reference, title: action.title, status: action.status })),
      permissions: {
        canEdit: !closed && hasPermission(user.access, 'risk:edit', row.careHomeId),
        canClose: hasPermission(user.access, 'risk:close', row.careHomeId),
        canRaiseAction: !closed && hasPermission(user.access, 'correctiveAction:create', row.careHomeId),
      },
    };
  }

  /** Counts for the dashboard, limited to the homes given. */
  async stats(user: RequestUser, homeIds: string[]): Promise<RiskStats> {
    const today = startOfUtcDay();
    const model = await this.scoringModel.current(user.organisationId);
    const open = await this.prisma.risk.findMany({
      where: { ...this.visibleTo(user), careHomeId: { in: homeIds }, status: { in: ACTIVE_RISK_STATUSES as unknown as never[] } },
      select: { residualScore: true, reviewDate: true },
    });
    const bands = open.map((row) => riskBandFor(row.residualScore, model.bandThresholds));
    const reviewsOverdue = await this.prisma.risk.count({ where: { ...this.visibleTo(user), careHomeId: { in: homeIds }, status: { in: REVIEWED_RISK_STATUSES as unknown as never[] }, reviewDate: { lt: today } } });
    return {
      open: open.length,
      critical: bands.filter((band) => band === 'CRITICAL').length,
      high: bands.filter((band) => band === 'HIGH').length,
      reviewsOverdue,
      averageResidual: open.length ? Math.round((open.reduce((sum, row) => sum + row.residualScore, 0) / open.length) * 10) / 10 : null,
    };
  }

  // ── writing ───────────────────────────────────────────────────────────────
  async create(user: RequestUser, dto: CreateRiskDto): Promise<RiskDetail> {
    this.access.assertHome(user, 'risk:create', dto.careHomeId);
    const home = await this.prisma.careHome.findFirst({ where: scopeToOrganisation(user.organisationId, { id: dto.careHomeId }), select: { id: true } });
    if (!home) throw new BadRequestException('That care home does not exist.');
    const model = await this.scoringModel.current(user.organisationId);
    this.assertRating(model, dto.likelihood, dto.impact);
    const after = this.afterControls(model, dto.residualLikelihood, dto.residualImpact);
    await this.categories.assertAvailable(user, dto.careHomeId, dto.category);
    await this.assertOwnerCan(user.organisationId, dto.ownerId, dto.careHomeId);
    if (dto.actionOwnerId) await this.assertPerson(user.organisationId, dto.actionOwnerId);

    const effectiveness = (dto.controlEffectiveness ?? 'NONE') as ControlEffectiveness;
    const inherent = inherentRiskScore(dto.likelihood, dto.impact);
    // Scored on the same grid as before controls when an after-controls rating is given, otherwise by how well the controls work.
    const residual = after ? after.likelihood * after.impact : residualRiskScore(inherent, effectiveness, model);
    const today = startOfUtcDay();
    const reviewDate = dto.reviewDate ? new Date(dto.reviewDate) : nextRiskReviewDate(today, riskBandFor(residual, model.bandThresholds), REVIEW_DAYS_BY_BAND);
    const reference = await this.references.next(user.organisationId, RISK_REFERENCE_PREFIX);
    const row = await this.prisma.risk.create({
      data: {
        organisationId: user.organisationId,
        careHomeId: dto.careHomeId,
        reference,
        title: dto.title.trim(),
        category: dto.category,
        description: dto.description.trim(),
        ownerId: dto.ownerId,
        identifiedAt: dto.identifiedAt ? new Date(dto.identifiedAt) : today,
        likelihood: dto.likelihood,
        impact: dto.impact,
        inherentScore: inherent,
        existingControls: dto.existingControls?.trim() || null,
        controlEffectiveness: effectiveness,
        residualLikelihood: after?.likelihood ?? null,
        residualImpact: after?.impact ?? null,
        residualScore: residual,
        mitigationPlan: dto.mitigationPlan?.trim() || null,
        actionOwnerId: dto.actionOwnerId,
        reviewDate,
        createdBy: CreatorHelper.resolve(user),
      },
    });
    await this.activity.add(user, user.organisationId, RISK_ENTITY, row.id, `Risk recorded: inherent ${inherent}, residual ${residual}`, 'STATUS_CHANGE');
    await this.auditLog.record(user, { action: 'risk.created', entityType: RISK_ENTITY, entityId: row.id, careHomeId: row.careHomeId });
    await this.tell(user, [row.ownerId, row.actionOwnerId], row.id, 'risk.assigned', 'A risk was assigned to you');
    return this.get(user, row.id);
  }

  async update(user: RequestUser, id: string, dto: UpdateRiskDto): Promise<RiskDetail> {
    const risk = await this.requireRow(user, id);
    this.access.assertHome(user, 'risk:edit', risk.careHomeId);
    if (risk.status === 'CLOSED') throw new ConflictException('This risk is closed. Reopen it before changing it.');
    const model = await this.scoringModel.current(user.organisationId);
    const likelihood = dto.likelihood ?? risk.likelihood;
    const impact = dto.impact ?? risk.impact;
    const effectiveness = (dto.controlEffectiveness ?? risk.controlEffectiveness) as ControlEffectiveness;
    const afterGiven = dto.residualLikelihood !== undefined || dto.residualImpact !== undefined;
    const rescored = dto.likelihood !== undefined || dto.impact !== undefined || dto.controlEffectiveness !== undefined || afterGiven;
    if (rescored) this.assertRating(model, likelihood, impact);
    const after = afterGiven
      ? this.afterControls(model, dto.residualLikelihood ?? risk.residualLikelihood ?? undefined, dto.residualImpact ?? risk.residualImpact ?? undefined)
      : risk.residualLikelihood && risk.residualImpact ? { likelihood: risk.residualLikelihood, impact: risk.residualImpact } : null;
    if (dto.category && dto.category !== risk.category) await this.categories.assertAvailable(user, risk.careHomeId, dto.category);
    if (dto.ownerId && dto.ownerId !== risk.ownerId) await this.assertOwnerCan(user.organisationId, dto.ownerId, risk.careHomeId);
    if (dto.actionOwnerId) await this.assertPerson(user.organisationId, dto.actionOwnerId);

    const inherent = rescored ? inherentRiskScore(likelihood, impact) : risk.inherentScore;
    const residual = rescored ? (after ? after.likelihood * after.impact : residualRiskScore(inherent, effectiveness, model)) : risk.residualScore;
    await this.prisma.risk.update({
      where: { id },
      data: {
        title: dto.title?.trim(),
        category: dto.category,
        description: dto.description?.trim(),
        ownerId: dto.ownerId,
        likelihood,
        impact,
        inherentScore: inherent,
        existingControls: dto.existingControls === undefined ? undefined : dto.existingControls.trim() || null,
        controlEffectiveness: effectiveness,
        residualLikelihood: after?.likelihood ?? null,
        residualImpact: after?.impact ?? null,
        residualScore: residual,
        mitigationPlan: dto.mitigationPlan === undefined ? undefined : dto.mitigationPlan.trim() || null,
        actionOwnerId: dto.actionOwnerId,
        reviewDate: dto.reviewDate ? new Date(dto.reviewDate) : undefined,
        updatedBy: CreatorHelper.resolve(user),
      },
    });
    const history = this.describeChanges(risk, { likelihood, impact, inherent, residual, effectiveness, controls: dto.existingControls, plan: dto.mitigationPlan });
    if (history) await this.activity.add(user, user.organisationId, RISK_ENTITY, id, history, 'STATUS_CHANGE');
    const changes = diffChanges(risk as unknown as Record<string, unknown>, { ...dto, reviewDate: dto.reviewDate ? new Date(dto.reviewDate) : undefined }, {
      title: 'Title', category: 'Category', description: 'What could go wrong', ownerId: 'Risk owner', likelihood: 'Likelihood before controls', impact: 'Impact before controls',
      residualLikelihood: 'Likelihood after controls', residualImpact: 'Impact after controls', existingControls: 'Controls in place', mitigationPlan: 'Plan to reduce the risk', actionOwnerId: 'Who carries out the plan', reviewDate: 'Next review',
    });
    await this.auditLog.record(user, { action: 'risk.updated', entityType: RISK_ENTITY, entityId: id, careHomeId: risk.careHomeId, metadata: { changes, note: changes.length ? `Edited: ${changes.map((change) => change.field).join(', ')}` : undefined, ...(rescored ? { from: { inherent: risk.inherentScore, residual: risk.residualScore }, to: { inherent, residual } } : {}) } });
    await this.tell(user, [dto.ownerId && dto.ownerId !== risk.ownerId ? dto.ownerId : null, dto.actionOwnerId && dto.actionOwnerId !== risk.actionOwnerId ? dto.actionOwnerId : null], id, 'risk.assigned', 'A risk was assigned to you');
    return this.get(user, id);
  }

  async comments(user: RequestUser, id: string) {
    await this.requireRow(user, id);
    return this.activity.list(user.organisationId, RISK_ENTITY, id);
  }

  async addComment(user: RequestUser, id: string, body: string) {
    await this.requireRow(user, id);
    await this.activity.add(user, user.organisationId, RISK_ENTITY, id, body);
    return this.activity.list(user.organisationId, RISK_ENTITY, id);
  }

  /** A copy of a risk, in the same home or another one, that starts open and is reviewed afresh. */
  async duplicate(user: RequestUser, id: string, targetHomeId?: string): Promise<RiskDetail> {
    const source = await this.requireRow(user, id);
    const careHomeId = targetHomeId ?? source.careHomeId;
    this.access.assertHome(user, 'risk:create', careHomeId);
    if (careHomeId !== source.careHomeId) {
      if (!(await this.prisma.careHome.count({ where: scopeToOrganisation(user.organisationId, { id: careHomeId }) }))) throw new BadRequestException('That care home does not exist.');
      await this.categories.assertAvailable(user, careHomeId, source.category);
    }
    // Another home's risk is owned by whoever copies it; within the same home the owner stays.
    const ownerId = careHomeId === source.careHomeId ? source.ownerId : user.id;
    await this.assertOwnerCan(user.organisationId, ownerId, careHomeId);
    const model = await this.scoringModel.current(user.organisationId);
    const today = startOfUtcDay();
    const reference = await this.references.next(user.organisationId, RISK_REFERENCE_PREFIX);
    const row = await this.prisma.risk.create({
      data: {
        organisationId: user.organisationId, careHomeId, reference, title: `${source.title} (copy)`.slice(0, 160), category: source.category, description: source.description, ownerId, identifiedAt: today,
        likelihood: source.likelihood, impact: source.impact, inherentScore: source.inherentScore, existingControls: source.existingControls, controlEffectiveness: source.controlEffectiveness,
        residualLikelihood: source.residualLikelihood, residualImpact: source.residualImpact, residualScore: source.residualScore, mitigationPlan: source.mitigationPlan,
        actionOwnerId: careHomeId === source.careHomeId ? source.actionOwnerId : null, duplicatedFromId: source.id,
        reviewDate: nextRiskReviewDate(today, riskBandFor(source.residualScore, model.bandThresholds), REVIEW_DAYS_BY_BAND), createdBy: CreatorHelper.resolve(user),
      },
    });
    await this.activity.add(user, user.organisationId, RISK_ENTITY, row.id, `Copied from ${source.reference}`, 'STATUS_CHANGE');
    await this.auditLog.record(user, { action: 'risk.duplicated', entityType: RISK_ENTITY, entityId: row.id, careHomeId, metadata: { note: `Copied from ${source.reference}` } });
    await this.auditLog.record(user, { action: 'risk.copied', entityType: RISK_ENTITY, entityId: source.id, careHomeId: source.careHomeId, metadata: { note: `A copy was made: ${row.reference}` } });
    return this.get(user, row.id);
  }

  /** Ties an action that already exists to this risk, so the risk shows what is being done about it. */
  async linkAction(user: RequestUser, id: string, actionId: string): Promise<RiskDetail> {
    const risk = await this.requireRow(user, id);
    this.access.assertHome(user, 'risk:edit', risk.careHomeId);
    this.access.assertHome(user, 'correctiveAction:edit', risk.careHomeId);
    const action = await this.prisma.correctiveAction.findFirst({ where: { ...scopeToOrganisation(user.organisationId), id: actionId, careHomeId: risk.careHomeId } });
    if (!action) throw new NotFoundException('That action was not found in this care home.');
    await this.prisma.correctiveAction.update({ where: { id: actionId }, data: { riskId: id, updatedBy: CreatorHelper.resolve(user) } });
    await this.auditLog.record(user, { action: 'risk.action.linked', entityType: RISK_ENTITY, entityId: id, careHomeId: risk.careHomeId, metadata: { note: `Action ${action.reference} linked` } });
    await this.auditLog.record(user, { action: 'action.risk.linked', entityType: 'CorrectiveAction', entityId: actionId, careHomeId: risk.careHomeId, metadata: { note: `Risk assessment ${risk.reference} linked` } });
    return this.get(user, id);
  }

  async unlinkAction(user: RequestUser, id: string, actionId: string): Promise<RiskDetail> {
    const risk = await this.requireRow(user, id);
    this.access.assertHome(user, 'risk:edit', risk.careHomeId);
    this.access.assertHome(user, 'correctiveAction:edit', risk.careHomeId);
    await this.prisma.correctiveAction.updateMany({ where: { ...scopeToOrganisation(user.organisationId), id: actionId, riskId: id }, data: { riskId: null } });
    await this.auditLog.record(user, { action: 'risk.action.unlinked', entityType: RISK_ENTITY, entityId: id, careHomeId: risk.careHomeId, metadata: { note: 'An action was unlinked' } });
    return this.get(user, id);
  }

  /** Both halves of the after-controls rating, or null when neither is given. */
  private afterControls(model: RiskScoringModelInput, likelihood?: number, impact?: number): { likelihood: number; impact: number } | null {
    if (likelihood === undefined && impact === undefined) return null;
    if (likelihood === undefined || impact === undefined) throw new BadRequestException('Give both the likelihood and the impact after controls.');
    this.assertRating(model, likelihood, impact);
    return { likelihood, impact };
  }

  // ── shared with the other risk services ───────────────────────────────────
  visibleTo(user: RequestUser) {
    return { ...scopeToOrganisation(user.organisationId), ...this.access.homeFilter(user, 'risk:view') };
  }

  async requireRow(user: RequestUser, id: string) {
    const row = await this.prisma.risk.findFirst({ where: { ...this.visibleTo(user), id } });
    if (!row) throw new NotFoundException('Risk not found.');
    return row;
  }

  async tell(user: RequestUser, recipients: Array<string | null | undefined>, riskId: string, type: string, title: string) {
    const ids = recipients.filter((id): id is string => !!id && id !== user.id);
    await this.notifications.notify(user.organisationId, ids, { type, title, link: `/risks/detail/?id=${riskId}` });
  }

  isOverdue(row: { status: string; reviewDate: Date }) {
    return isReviewOverdue(row, startOfUtcDay());
  }

  private assertRating(model: RiskScoringModelInput, likelihood: number, impact: number) {
    const problem = validateRiskRating(model, likelihood, impact);
    if (problem) throw new BadRequestException(problem);
  }

  private async assertOwnerCan(organisationId: string, ownerId: string, careHomeId: string) {
    await this.assertPerson(organisationId, ownerId);
    const eligible = await this.access.usersWithPermission(organisationId, 'risk:edit', careHomeId);
    if (!eligible.includes(ownerId)) throw new BadRequestException('That person cannot manage risks in this care home, so they cannot own this one.');
  }

  private async assertPerson(organisationId: string, userId: string) {
    if (!(await this.prisma.user.count({ where: { id: userId, organisationId, accountStatus: { not: 'DEACTIVATED' } } }))) throw new BadRequestException('That person does not belong to this organisation.');
  }

  /** One line for the history; null when nothing a reader would care about changed. */
  private describeChanges(
    before: { likelihood: number; impact: number; inherentScore: number; residualScore: number; controlEffectiveness: string; existingControls: string | null; mitigationPlan: string | null },
    after: { likelihood: number; impact: number; inherent: number; residual: number; effectiveness: string; controls?: string; plan?: string },
  ): string | null {
    const parts: string[] = [];
    if (before.likelihood !== after.likelihood || before.impact !== after.impact) parts.push(`rating ${before.likelihood}×${before.impact} → ${after.likelihood}×${after.impact}`);
    if (before.inherentScore !== after.inherent) parts.push(`inherent score ${before.inherentScore} → ${after.inherent}`);
    if (before.controlEffectiveness !== after.effectiveness) parts.push(`controls ${before.controlEffectiveness.toLowerCase()} → ${after.effectiveness.toLowerCase()}`);
    if (before.residualScore !== after.residual) parts.push(`residual score ${before.residualScore} → ${after.residual}`);
    if (after.controls !== undefined && (after.controls.trim() || null) !== before.existingControls) parts.push('existing controls updated');
    if (after.plan !== undefined && (after.plan.trim() || null) !== before.mitigationPlan) parts.push('mitigation plan updated');
    return parts.length ? `Risk changed: ${parts.join('; ')}` : null;
  }
}
