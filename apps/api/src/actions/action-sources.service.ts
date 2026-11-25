import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '@growthplug-care/db';
import type { CorrectiveActionSource, RequestUser, RiskLevel } from '@growthplug-care/shared-types';
import { startOfUtcDay } from '@growthplug-care/shared-utils';
import { AccessService } from '../access/access.service';
import { scopeToOrganisation } from '../common/helpers/organisation-scope.helper';
import { ACTION_RECORD_SOURCES } from './constants/action-record-sources.constants';
import { ACTION_TITLE_LENGTH, DUE_DAYS_BY_PRIORITY } from './constants/action.constants';
import type { CreateActionDto } from './dto/action.dto';
import type { ResolvedActionSource } from './interfaces/action-source.interface';

/** Works out what an action came from: a finding, a compliance review, or nothing (a manual action). */
@Injectable()
export class ActionSourcesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly access: AccessService,
  ) {}

  /** Turns a create request into a home, defaults and source details, checking the user may see the source. */
  async resolve(user: RequestUser, dto: CreateActionDto): Promise<ResolvedActionSource> {
    const type = dto.sourceType ?? (dto.sourceId ? 'AUDIT_FINDING' : 'MANUAL');
    if (type === 'AUDIT_FINDING') return this.fromFinding(user, dto);
    if (type === 'COMPLIANCE_REVIEW') return this.fromReview(user, dto);
    if (ACTION_RECORD_SOURCES[type as CorrectiveActionSource]) return this.fromRecord(user, dto, type as CorrectiveActionSource);
    if (!dto.careHomeId) throw new BadRequestException('Choose the care home this action is for.');
    const home = await this.prisma.careHome.findFirst({ where: scopeToOrganisation(user.organisationId, { id: dto.careHomeId }), select: { id: true, homeManagerId: true } });
    if (!home) throw new BadRequestException('That care home does not exist.');
    return { careHomeId: home.id, sourceType: 'MANUAL', sourceId: null, sourceReference: null, sourceTitle: null, description: undefined, priority: undefined, managerId: home.homeManagerId };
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
    const review = await this.prisma.complianceReview.findFirst({ where: scopeToOrganisation(user.organisationId, { id: dto.sourceId }), include: { assignment: { include: { requirement: { select: { title: true, reference: true } } } } } });
    if (!review) throw new NotFoundException('That review was not found.');
    this.access.assertHome(user, 'compliance:view', review.careHomeId);
    const home = await this.prisma.careHome.findFirst({ where: { id: review.careHomeId }, select: { homeManagerId: true } });
    return this.describeReview(review, review.assignment.requirement, home?.homeManagerId ?? null);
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
      priority: record.severity,
      managerId: home?.homeManagerId ?? null,
    };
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
    review: { id: string; careHomeId: string; newStatus: string; riskAssessment: string | null; comments: string | null },
    requirement: { title: string; reference: string },
    managerId: string | null,
  ): ResolvedActionSource {
    const fallback: RiskLevel = review.newStatus === 'NON_COMPLIANT' ? 'HIGH' : 'MEDIUM';
    return {
      careHomeId: review.careHomeId,
      sourceType: 'COMPLIANCE_REVIEW',
      sourceId: review.id,
      sourceReference: requirement.reference,
      sourceTitle: requirement.title,
      description: review.comments ?? undefined,
      priority: (review.riskAssessment as RiskLevel | null) ?? fallback,
      managerId,
      defaultTitle: `${review.newStatus === 'NON_COMPLIANT' ? 'Resolve non-compliance' : 'Close the gap'}: ${requirement.title}`.slice(0, ACTION_TITLE_LENGTH),
    };
  }

  /** The page of the record an action came from, or null when the viewer could not open it anyway. */
  async linkFor(action: { sourceType: string; sourceId: string | null; careHomeId: string }): Promise<string | null> {
    if (!action.sourceId) return null;
    if (action.sourceType === 'AUDIT_FINDING') {
      const finding = await this.prisma.auditFinding.findFirst({ where: { id: action.sourceId }, select: { auditId: true } });
      return finding ? `/audits/detail/?id=${finding.auditId}` : null;
    }
    if (action.sourceType === 'COMPLIANCE_REVIEW') {
      const review = await this.prisma.complianceReview.findFirst({ where: { id: action.sourceId }, select: { assignmentId: true } });
      return review ? `/compliance/detail/?id=${review.assignmentId}` : null;
    }
    const record = ACTION_RECORD_SOURCES[action.sourceType as CorrectiveActionSource];
    return record ? `${record.path}?id=${action.sourceId}` : null;
  }

  dueDateFor(priority: RiskLevel): Date {
    const due = startOfUtcDay();
    due.setUTCDate(due.getUTCDate() + DUE_DAYS_BY_PRIORITY[priority]);
    return due;
  }
}
