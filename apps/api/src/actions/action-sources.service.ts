import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '@growthplug-care/db';
import { DEFAULT_RISK_SCORING_MODEL, riskBandFor, type CorrectiveActionSource, type RequestUser, type RiskBandThresholds, type RiskLevel } from '@growthplug-care/shared-types';
import { AccessService } from '../access/access.service';
import { scopeToOrganisation } from '../common/helpers/organisation-scope.helper';
import { ACTION_RECORD_SOURCES } from './constants/action-record-sources.constants';
import { ActionSlaService } from './action-sla.service';
import { ACTION_TITLE_LENGTH, INSPECTION_RATING_PRIORITY } from './constants/action.constants';
import type { CreateActionDto } from './dto/action.dto';
import type { ResolvedActionSource } from './interfaces/action-source.interface';

/** Works out what an action came from: a finding, a compliance review, or nothing (a manual action). */
@Injectable()
export class ActionSourcesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly access: AccessService,
    private readonly sla: ActionSlaService,
  ) {}

  /** Turns a create request into a home, defaults and source details, checking the user may see the source. */
  async resolve(user: RequestUser, dto: CreateActionDto): Promise<ResolvedActionSource> {
    const type = dto.sourceType ?? (dto.sourceId ? 'AUDIT_FINDING' : 'MANUAL');
    if (type === 'AUDIT_FINDING' && dto.sourceId) return this.fromFinding(user, dto);
    if (type === 'COMPLIANCE_REVIEW') return this.fromReview(user, dto);
    if (ACTION_RECORD_SOURCES[type as CorrectiveActionSource]) return this.fromRecord(user, dto, type as CorrectiveActionSource);
    if (type === 'INSPECTION' && dto.sourceId) return this.fromOutcome(user, dto);
    if (!dto.careHomeId) throw new BadRequestException('Choose the care home this action is for.');
    const home = await this.prisma.careHome.findFirst({ where: scopeToOrganisation(user.organisationId, { id: dto.careHomeId }), select: { id: true, homeManagerId: true } });
    if (!home) throw new BadRequestException('That care home does not exist.');
    // Gaps found by a CQC assessment, an inspection, an audit or a regulatory breach keep their own source so they can be told apart.
    const named = (['CQC_ASSESSMENT', 'INSPECTION', 'REGULATORY_BREACH', 'AUDIT_FINDING'] as const).find((entry) => entry === type);
    let reference = dto.sourceReference?.trim() || null;
    let sourceId: string | null = null;
    if (named === 'CQC_ASSESSMENT' && dto.sourceId) {
      const assessment = await this.prisma.cqcAssessment.findFirst({ where: scopeToOrganisation(user.organisationId, { id: dto.sourceId }), select: { id: true, reference: true } });
      if (!assessment) throw new NotFoundException('That assessment was not found.');
      sourceId = assessment.id;
      reference = assessment.reference;
    }
    return { careHomeId: home.id, sourceType: named ?? 'MANUAL', sourceId, sourceReference: reference, sourceTitle: null, description: undefined, priority: undefined, managerId: home.homeManagerId };
  }

  /** An action raised from inside an official inspection report takes its home, reference and wording from it. */
  private async fromOutcome(user: RequestUser, dto: CreateActionDto): Promise<ResolvedActionSource> {
    const outcome = await this.prisma.inspectionOutcome.findFirst({ where: scopeToOrganisation(user.organisationId, { id: dto.sourceId }) });
    if (!outcome) throw new NotFoundException('That inspection report was not found.');
    this.access.assertHome(user, 'compliance:view', outcome.careHomeId);
    const home = await this.prisma.careHome.findFirst({ where: { id: outcome.careHomeId }, select: { homeManagerId: true } });
    const date = outcome.inspectedAt.toISOString().slice(0, 10);
    return {
      careHomeId: outcome.careHomeId,
      sourceType: 'INSPECTION',
      sourceId: outcome.id,
      sourceReference: outcome.reference,
      sourceTitle: `${outcome.inspectorBody} inspection, ${date}`,
      description: outcome.overallRating === 'OUTSTANDING' || outcome.overallRating === 'GOOD' ? undefined : `From the ${outcome.inspectorBody} inspection on ${date}, rated ${outcome.overallRating.replace(/_/g, ' ').toLowerCase()}.`,
      priority: INSPECTION_RATING_PRIORITY[outcome.overallRating],
      managerId: home?.homeManagerId ?? null,
    };
  }

  private async fromFinding(user: RequestUser, dto: CreateActionDto): Promise<ResolvedActionSource> {
    if (!dto.sourceId) throw new BadRequestException('Choose the finding this action is for.');
    const finding = await this.prisma.auditFinding.findFirst({ where: scopeToOrganisation(user.organisationId, { id: dto.sourceId }), include: { audit: { select: { reference: true, title: true } } } });
    if (!finding) throw new NotFoundException('That finding was not found.');
    this.access.assertHome(user, 'audit:view', finding.careHomeId);
    const home = await this.prisma.careHome.findFirst({ where: { id: finding.careHomeId }, select: { homeManagerId: true } });
    return this.describeFinding(finding, finding.audit, home?.homeManagerId ?? null);
  }

  private async fromReview(user: RequestUser, dto: CreateActionDto): Promise<ResolvedActionSource> {
    if (!dto.sourceId) throw new BadRequestException('Choose the review this action is for.');
    const review = await this.prisma.complianceReview.findFirst({ where: scopeToOrganisation(user.organisationId, { id: dto.sourceId }), include: { assignment: { include: { requirement: { select: { title: true, reference: true, sourceReference: true, regulations: { select: { reference: true } } } } } } } });
    if (!review) throw new NotFoundException('That review was not found.');
    this.access.assertHome(user, 'compliance:view', review.careHomeId);
    const home = await this.prisma.careHome.findFirst({ where: { id: review.careHomeId }, select: { homeManagerId: true } });
    const evidenceCount = await this.prisma.evidence.count({ where: { organisationId: user.organisationId, linkedEntityType: 'ComplianceReview', linkedEntityId: review.id } });
    return this.describeReview({ ...review, evidenceCount }, review.assignment.requirement, home?.homeManagerId ?? null);
  }

  /** An incident, safeguarding case, risk or complaint. The caller must be allowed to view that record. */
  private async fromRecord(user: RequestUser, dto: CreateActionDto, type: CorrectiveActionSource): Promise<ResolvedActionSource> {
    const config = ACTION_RECORD_SOURCES[type];
    if (!config || !dto.sourceId) throw new BadRequestException('Choose the record this action is for.');
    // The delegates differ in their fields, so read only what they all share.
    const delegate = this.prisma[config.model] as unknown as { findFirst(args: object): Promise<{ id: string; reference: string; careHomeId: string; title?: string; severity?: RiskLevel } | null> };
    const record = await delegate.findFirst({ where: scopeToOrganisation(user.organisationId, { id: dto.sourceId }) });
    if (!record) throw new NotFoundException('That record was not found.');
    this.access.assertHome(user, config.viewPermission, record.careHomeId);
    const home = await this.prisma.careHome.findFirst({ where: { id: record.careHomeId }, select: { homeManagerId: true } });
    return {
      careHomeId: record.careHomeId,
      sourceType: type,
      sourceId: record.id,
      sourceReference: record.reference,
      sourceTitle: config.hideTitle ? null : (record.title ?? null),
      description: undefined,
      // An action for a risk is as urgent as the risk is, so its due date follows the organisation's service level for that band.
      priority: type === 'RISK' ? await this.riskBand(user.organisationId, record.id) : record.severity,
      managerId: home?.homeManagerId ?? null,
    };
  }

  private async riskBand(organisationId: string, riskId: string): Promise<RiskLevel | undefined> {
    const [risk, model] = await Promise.all([
      this.prisma.risk.findFirst({ where: { id: riskId, organisationId }, select: { residualScore: true } }),
      this.prisma.riskScoringModel.findUnique({ where: { organisationId }, select: { bandThresholds: true } }),
    ]);
    if (!risk) return undefined;
    return riskBandFor(risk.residualScore, (model?.bandThresholds as unknown as RiskBandThresholds | undefined) ?? DEFAULT_RISK_SCORING_MODEL.bandThresholds);
  }

  describeFinding(
    finding: { id: string; reference: string; title: string; description: string | null; severity: string; careHomeId: string },
    audit: { reference: string; title: string },
    managerId: string | null,
  ): ResolvedActionSource {
    return {
      careHomeId: finding.careHomeId,
      sourceType: 'AUDIT_FINDING',
      sourceId: finding.id,
      sourceReference: finding.reference,
      sourceTitle: `${audit.reference} · ${audit.title}`,
      description: finding.description ?? undefined,
      priority: finding.severity as RiskLevel,
      managerId,
      defaultTitle: `Put right: ${finding.title}`.slice(0, ACTION_TITLE_LENGTH),
    };
  }

  describeReview(
    review: { id: string; careHomeId: string; newStatus: string; riskAssessment: string | null; comments: string | null; identifiedIssues?: string | null; recommendedActions?: string | null; evidenceCount?: number },
    requirement: { title: string; reference: string; sourceReference?: string | null; regulations?: Array<{ reference: string }> },
    managerId: string | null,
  ): ResolvedActionSource {
    const fallback: RiskLevel = review.newStatus === 'NON_COMPLIANT' ? 'HIGH' : 'MEDIUM';
    return {
      careHomeId: review.careHomeId,
      sourceType: 'COMPLIANCE_REVIEW',
      sourceId: review.id,
      sourceReference: requirement.reference,
      sourceTitle: requirement.title,
      description: this.reviewDescription(review, requirement),
      priority: (review.riskAssessment as RiskLevel | null) ?? fallback,
      managerId,
      defaultTitle: `${review.newStatus === 'NON_COMPLIANT' ? 'Resolve non-compliance' : 'Close the gap'}: ${requirement.title}`.slice(0, ACTION_TITLE_LENGTH),
    };
  }

  /** What the action carries over from the review: the gap, what was recommended, the requirement, its regulation and the evidence. */
  private reviewDescription(
    review: { comments: string | null; identifiedIssues?: string | null; recommendedActions?: string | null; evidenceCount?: number },
    requirement: { title: string; reference: string; sourceReference?: string | null; regulations?: Array<{ reference: string }> },
  ): string | undefined {
    const regulation = requirement.regulations?.length ? requirement.regulations.map((item) => item.reference).join(', ') : requirement.sourceReference;
    const lines = [
      `Requirement: ${requirement.reference} ${requirement.title}`,
      regulation ? `Regulation or standard: ${regulation}` : null,
      `Compliance gap: ${review.identifiedIssues?.trim() || review.comments?.trim() || 'Not described'}`,
      review.recommendedActions?.trim() ? `Recommended actions: ${review.recommendedActions.trim()}` : null,
      review.evidenceCount ? `Evidence linked to the review: ${review.evidenceCount} file${review.evidenceCount === 1 ? '' : 's'}` : null,
    ];
    return lines.filter(Boolean).join('\n');
  }

  /** The page of the record an action came from, or null when the viewer could not open it anyway. */
  async linkFor(action: { sourceType: string; sourceId: string | null; careHomeId: string }): Promise<string | null> {
    if (!action.sourceId) return null;
    if (action.sourceType === 'AUDIT_FINDING') {
      const finding = await this.prisma.auditFinding.findFirst({ where: { id: action.sourceId }, select: { auditId: true } });
      return finding ? `/audits/detail/?id=${finding.auditId}` : null;
    }
    if (action.sourceType === 'INSPECTION') return `/compliance/cqc/assessments/outcome/?id=${action.sourceId}`;
    if (action.sourceType === 'COMPLIANCE_REVIEW') {
      const review = await this.prisma.complianceReview.findFirst({ where: { id: action.sourceId }, select: { assignmentId: true } });
      return review ? `/compliance/detail/?id=${review.assignmentId}` : null;
    }
    const record = ACTION_RECORD_SOURCES[action.sourceType as CorrectiveActionSource];
    return record ? `${record.path}?id=${action.sourceId}` : null;
  }

  /** The organisation's service level for how long an action of this level may stay open. */
  dueDateFor(organisationId: string, priority: RiskLevel): Promise<Date> {
    return this.sla.dueDateFor(organisationId, priority);
  }
}
