import { BadRequestException, Injectable } from '@nestjs/common';
import { PrismaService } from '@growthplug-care/db';
import {
  DEFAULT_RISK_SCORING_MODEL,
  inherentRiskScore,
  residualRiskScore,
  validateRiskScoringModel,
  type ControlEffectiveness,
  type RecalculateResult,
  type RequestUser,
  type RiskBandThresholds,
  type RiskScoringModelInput,
  type RiskScoringModelView,
} from '@growthplug-care/shared-types';
import { ActivityService } from '../activity/activity.service';
import { AuditService } from '../audit/audit.service';
import { scopeToOrganisation } from '../common/helpers/organisation-scope.helper';
import { RISK_ENTITY } from './constants/risk.constants';
import type { SaveScoringModelDto } from './dto/risk.dto';

/** The organisation's likelihood x impact matrix, band limits and control reductions. */
@Injectable()
export class RiskScoringModelService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly auditLog: AuditService,
    private readonly activity: ActivityService,
  ) {}

  /** The saved model, or the built-in 5 x 5 when the organisation has not saved one. */
  async current(organisationId: string): Promise<RiskScoringModelInput> {
    return (await this.view(organisationId)) satisfies RiskScoringModelInput;
  }

  async view(organisationId: string): Promise<RiskScoringModelView> {
    const row = await this.prisma.riskScoringModel.findUnique({ where: { organisationId } });
    if (!row) return { ...DEFAULT_RISK_SCORING_MODEL, isDefault: true, updatedAt: null };
    return {
      likelihoodLabels: row.likelihoodLabels,
      impactLabels: row.impactLabels,
      bandThresholds: row.bandThresholds as unknown as RiskBandThresholds,
      controlReductions: row.controlReductions as unknown as Record<ControlEffectiveness, number>,
      isDefault: false,
      updatedAt: row.updatedAt.toISOString(),
    };
  }

  async save(user: RequestUser, dto: SaveScoringModelDto): Promise<RiskScoringModelView> {
    const model: RiskScoringModelInput = {
      likelihoodLabels: dto.likelihoodLabels.map((label) => label.trim()),
      impactLabels: dto.impactLabels.map((label) => label.trim()),
      bandThresholds: { low: dto.bandThresholds.low, medium: dto.bandThresholds.medium, high: dto.bandThresholds.high },
      controlReductions: { NONE: dto.controlReductions.NONE, WEAK: dto.controlReductions.WEAK, PARTIAL: dto.controlReductions.PARTIAL, STRONG: dto.controlReductions.STRONG },
    };
    const problem = validateRiskScoringModel(model);
    if (problem) throw new BadRequestException(problem);
    const data = { ...model, bandThresholds: { ...model.bandThresholds }, controlReductions: { ...model.controlReductions } };
    await this.prisma.riskScoringModel.upsert({ where: { organisationId: user.organisationId }, create: { organisationId: user.organisationId, ...data }, update: data });
    await this.auditLog.record(user, { action: 'risk.scoring-model.saved', entityType: 'RiskScoringModel', metadata: { size: `${model.likelihoodLabels.length}x${model.impactLabels.length}`, thresholds: model.bandThresholds } });
    return this.view(user.organisationId);
  }

  /**
   * Re-scores every risk with today's model. Saving a model never does this on its own, so existing
   * scores only move when someone chooses to. Ratings outside a smaller matrix are brought back inside it.
   */
  async recalculate(user: RequestUser): Promise<RecalculateResult> {
    const model = await this.current(user.organisationId);
    const risks = await this.prisma.risk.findMany({ where: scopeToOrganisation(user.organisationId), select: { id: true, likelihood: true, impact: true, inherentScore: true, residualScore: true, controlEffectiveness: true } });
    let changed = 0;
    let clamped = 0;
    for (const risk of risks) {
      const likelihood = Math.min(risk.likelihood, model.likelihoodLabels.length);
      const impact = Math.min(risk.impact, model.impactLabels.length);
      const inherent = inherentRiskScore(likelihood, impact);
      const residual = residualRiskScore(inherent, risk.controlEffectiveness, model);
      if (likelihood !== risk.likelihood || impact !== risk.impact) clamped++;
      if (likelihood === risk.likelihood && impact === risk.impact && inherent === risk.inherentScore && residual === risk.residualScore) continue;
      await this.prisma.risk.update({ where: { id: risk.id }, data: { likelihood, impact, inherentScore: inherent, residualScore: residual } });
      await this.activity.add(user, user.organisationId, RISK_ENTITY, risk.id, `Re-scored with the current scoring model: inherent ${risk.inherentScore} → ${inherent}, residual ${risk.residualScore} → ${residual}`, 'SYSTEM');
      changed++;
    }
    const result = { checked: risks.length, changed, clamped };
    await this.auditLog.record(user, { action: 'risk.scores.recalculated', entityType: 'Risk', metadata: result });
    return result;
  }
}
