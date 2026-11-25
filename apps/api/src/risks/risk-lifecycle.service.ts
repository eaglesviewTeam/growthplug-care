import { BadRequestException, ConflictException, Injectable } from '@nestjs/common';
import { PrismaService } from '@growthplug-care/db';
import { startOfUtcDay } from '@growthplug-care/shared-utils';
import { REVIEW_DAYS_BY_BAND, nextRiskReviewDate, riskBandFor, type RequestUser, type RiskDetail } from '@growthplug-care/shared-types';
import { AccessService } from '../access/access.service';
import { ActivityService } from '../activity/activity.service';
import { AuditService } from '../audit/audit.service';
import { CreatorHelper } from '../common/helpers/creator.helper';
import { TasksService } from '../tasks/tasks.service';
import { RISK_ENTITY } from './constants/risk.constants';
import type { ChangeRiskStatusDto, MarkReviewedDto } from './dto/risk.dto';
import { RiskScoringModelService } from './risk-scoring-model.service';
import { RisksService } from './risks.service';

const COMMENT_MINIMUM = 3;

/** Reviewing a risk and moving it between open, mitigating, accepted and closed. */
@Injectable()
export class RiskLifecycleService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly access: AccessService,
    private readonly auditLog: AuditService,
    private readonly activity: ActivityService,
    private readonly tasks: TasksService,
    private readonly risks: RisksService,
    private readonly scoringModel: RiskScoringModelService,
  ) {}

  /** Records that the risk was looked at and sets when it is next due. */
  async markReviewed(user: RequestUser, id: string, dto: MarkReviewedDto): Promise<RiskDetail> {
    const risk = await this.risks.requireRow(user, id);
    this.access.assertHome(user, 'risk:edit', risk.careHomeId);
    if (risk.status === 'CLOSED') throw new ConflictException('A closed risk is not reviewed.');
    const model = await this.scoringModel.current(user.organisationId);
    const band = riskBandFor(risk.residualScore, model.bandThresholds);
    const next = nextRiskReviewDate(startOfUtcDay(), band, REVIEW_DAYS_BY_BAND, dto.nextReviewInDays);
    await this.prisma.risk.update({ where: { id }, data: { reviewDate: next, updatedBy: CreatorHelper.resolve(user) } });
    await this.tasks.completeForSource(RISK_ENTITY, id, 'RISK');
    const note = dto.comment?.trim() ? `: ${dto.comment.trim()}` : '';
    await this.activity.add(user, user.organisationId, RISK_ENTITY, id, `Reviewed. Next review ${next.toISOString().slice(0, 10)}${note}`, 'STATUS_CHANGE');
    await this.auditLog.record(user, { action: 'risk.reviewed', entityType: RISK_ENTITY, entityId: id, careHomeId: risk.careHomeId, metadata: { nextReview: next.toISOString().slice(0, 10) } });
    return this.risks.get(user, id);
  }

  async changeStatus(user: RequestUser, id: string, dto: ChangeRiskStatusDto): Promise<RiskDetail> {
    const risk = await this.risks.requireRow(user, id);
    const target = dto.status;
    if (target === risk.status) throw new ConflictException('The risk is already in that status.');
    const comment = dto.comment?.trim() ?? '';
    const needsComment = target === 'ACCEPTED' || target === 'CLOSED' || risk.status === 'CLOSED' || risk.status === 'ACCEPTED';
    if (needsComment && comment.length < COMMENT_MINIMUM) throw new BadRequestException('Please say why, in a few words.');

    this.access.assertHome(user, 'risk:edit', risk.careHomeId);
    if (target === 'CLOSED') this.access.assertHome(user, 'risk:close', risk.careHomeId);
    if (target === 'ACCEPTED') {
      const model = await this.scoringModel.current(user.organisationId);
      const band = riskBandFor(risk.residualScore, model.bandThresholds);
      if (band === 'HIGH' || band === 'CRITICAL') this.access.assertHome(user, 'risk:close', risk.careHomeId);
    }
    await this.prisma.risk.update({
      where: { id },
      data: { status: target as never, closedAt: target === 'CLOSED' ? new Date() : null, updatedBy: CreatorHelper.resolve(user) },
    });
    if (target === 'CLOSED') await this.tasks.completeForSource(RISK_ENTITY, id, 'RISK');
    await this.activity.add(user, user.organisationId, RISK_ENTITY, id, `Status ${risk.status.toLowerCase()} → ${target.toLowerCase()}${comment ? `: ${comment}` : ''}`, 'STATUS_CHANGE');
    await this.auditLog.record(user, { action: `risk.${target.toLowerCase()}`, entityType: RISK_ENTITY, entityId: id, careHomeId: risk.careHomeId, metadata: { from: risk.status, to: target } });
    await this.risks.tell(user, [risk.ownerId, risk.actionOwnerId], id, 'risk.status', 'A risk you look after changed status');
    return this.risks.get(user, id);
  }
}
