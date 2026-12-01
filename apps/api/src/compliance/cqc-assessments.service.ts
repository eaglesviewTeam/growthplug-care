import { BadRequestException, ConflictException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '@growthplug-care/db';
import {
  CQC_DOMAINS,
  emptyConcerns,
  hasPermission,
  rateAssessment,
  type CqcAssessmentDetail,
  type CqcAssessmentItemView,
  type CqcAssessmentResult,
  type CqcAssessmentSummary,
  type CqcDomain,
  type CqcRating,
  type EngineConcerns,
  type Paginated,
  type RequestUser,
} from '@growthplug-care/shared-types';
import { AccessService } from '../access/access.service';
import { AuditService } from '../audit/audit.service';
import { Pagination } from '../common/dto/pagination.dto';
import { CreatorHelper } from '../common/helpers/creator.helper';
import { scopeToOrganisation, searchFilter } from '../common/helpers/organisation-scope.helper';
import { NotificationsService } from '../notifications/notifications.service';
import { ReferenceService } from '../reference/reference.service';
import { CqcMethodologyService } from './cqc-methodology.service';
import { AssessmentQueryDto, DecideAssessmentDto, RespondDto, StartAssessmentDto } from './dto/cqc-assessment.dto';

const REFERENCE_PREFIX = 'CQCA';
const OPEN_ACTION_STATUSES = ['CLOSED', 'CANCELLED', 'VERIFIED'] as const;

/**
 * CQC self-assessments of one care home. Starting one copies the framework items in, so later changes to the framework
 * never alter it. The rating engine works out an indicative result; a different manager approves it, and only an
 * approved result is used elsewhere.
 */
@Injectable()
export class CqcAssessmentsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly access: AccessService,
    private readonly audit: AuditService,
    private readonly references: ReferenceService,
    private readonly notifications: NotificationsService,
    private readonly methodology: CqcMethodologyService,
  ) {}

  async list(user: RequestUser, query: AssessmentQueryDto): Promise<Paginated<CqcAssessmentSummary>> {
    const where = {
      ...scopeToOrganisation(user.organisationId),
      ...this.access.homeFilter(user, 'compliance:view', 'careHomeId'),
      ...(query.careHomeId ? { careHomeId: query.careHomeId } : {}),
      ...(query.assessmentStatus ? { status: query.assessmentStatus as never } : {}),
      ...searchFilter(query.search, ['name', 'reference']),
    };
    const [rows, total] = await Promise.all([
      this.prisma.cqcAssessment.findMany({ where, orderBy: { createdAt: 'desc' }, skip: query.skip, take: query.limit, include: { items: { select: { rating: true, insufficientEvidence: true } } } }),
      this.prisma.cqcAssessment.count({ where }),
    ]);
    const summaries = await this.summaries(rows);
    return Pagination.of(summaries, total, query) as unknown as Paginated<CqcAssessmentSummary>;
  }

  async get(user: RequestUser, id: string): Promise<CqcAssessmentDetail> {
    const row = await this.requireVisible(user, id);
    const items = await this.itemViews(row);
    const [summary] = await this.summaries([row]);
    const names = await this.names([row.submittedById, row.decidedById]);
    const result = row.status === 'APPROVED' ? (row.approvedResult as unknown as CqcAssessmentResult) : row.status === 'PENDING_REVIEW' ? (row.result as unknown as CqcAssessmentResult) : await this.compute(row, items);
    return {
      ...summary,
      items,
      result,
      approvedResult: (row.approvedResult as unknown as CqcAssessmentResult) ?? null,
      decisionComments: row.decisionComments,
      decidedByName: row.decidedById ? names.get(row.decidedById) ?? null : null,
      submittedByName: row.submittedById ? names.get(row.submittedById) ?? null : null,
      can: { respond: this.canRespond(user, row), submit: this.canRespond(user, row), decide: this.canDecide(user, row) },
    };
  }

  async start(user: RequestUser, dto: StartAssessmentDto): Promise<CqcAssessmentDetail> {
    this.access.assertHome(user, 'compliance:create', dto.careHomeId);
    if (new Date(dto.periodEnd) < new Date(dto.periodStart)) throw new BadRequestException('The assessment period ends before it starts.');
    const framework = await this.prisma.assessmentFramework.findFirst({ where: scopeToOrganisation(user.organisationId, { id: dto.frameworkId, isActive: true }) });
    if (!framework) throw new NotFoundException('That framework was not found.');
    const lead = await this.prisma.user.findFirst({ where: { id: dto.leadId, organisationId: user.organisationId, accountStatus: 'ACTIVE' }, select: { id: true } });
    if (!lead) throw new BadRequestException('Choose an active person as the assessment lead.');
    const domains = (dto.domains?.length ? dto.domains : [...CQC_DOMAINS]) as CqcDomain[];
    const published = { organisationId: user.organisationId, frameworkId: dto.frameworkId, status: 'PUBLISHED' as const, isActive: true, domain: { in: domains as never[] } };
    const [statements, kloes] = await Promise.all([
      dto.frameworkKind === 'QUALITY_STATEMENTS' ? this.prisma.qualityStatement.findMany({ where: published, orderBy: [{ domain: 'asc' }, { sortOrder: 'asc' }] }) : [],
      dto.frameworkKind === 'KLOES' ? this.prisma.kloe.findMany({ where: published, orderBy: [{ domain: 'asc' }, { sortOrder: 'asc' }] }) : [],
    ]);
    const count = statements.length + kloes.length;
    if (!count) throw new BadRequestException('There are no published items in that framework for the chosen domains. Publish some first.');

    const reference = await this.references.next(user.organisationId, REFERENCE_PREFIX);
    const created = await this.prisma.cqcAssessment.create({
      data: {
        organisationId: user.organisationId, reference, name: dto.name, careHomeId: dto.careHomeId, frameworkId: dto.frameworkId,
        frameworkKind: dto.frameworkKind as never, frameworkVersion: `${framework.name}, ${count} item${count === 1 ? '' : 's'}, ${new Date().toISOString().slice(0, 10)}`,
        domains: domains as never, periodStart: new Date(dto.periodStart), periodEnd: new Date(dto.periodEnd), leadId: dto.leadId, type: dto.type as never,
        status: 'IN_PROGRESS', createdBy: CreatorHelper.resolve(user),
        items: {
          create: [
            ...statements.map((entry, index) => ({ itemKind: 'STATEMENT', sourceId: entry.id, reference: entry.reference, title: entry.title, description: entry.description, domain: entry.domain, questions: entry.assessmentQuestions as never, expectedOutcomes: entry.expectedOutcomes, sourceVersion: entry.version, sortOrder: index })),
            ...kloes.map((entry, index) => ({ itemKind: 'KLOE', sourceId: entry.id, reference: entry.reference, title: entry.question, description: entry.description, domain: entry.domain, questions: entry.assessmentQuestions as never, expectedOutcomes: entry.expectedOutcomes, sourceVersion: entry.version, sortOrder: index })),
          ],
        },
      },
    });
    if (dto.leadId !== user.id) {
      await this.notifications.notify(user.organisationId, [dto.leadId], { type: 'cqc.assessment.assigned', title: 'You are leading a CQC assessment', body: dto.name, link: `/compliance/cqc/assessments/detail/?id=${created.id}`, careHomeId: dto.careHomeId });
    }
    await this.audit.record(user, { action: 'cqc.assessment.started', entityType: 'CqcAssessment', entityId: created.id, careHomeId: dto.careHomeId });
    return this.get(user, created.id);
  }

  async respond(user: RequestUser, id: string, itemId: string, dto: RespondDto): Promise<CqcAssessmentDetail> {
    const row = await this.requireVisible(user, id);
    if (!this.canRespond(user, row)) throw new ForbiddenException('Only the assessment lead, or someone who can edit compliance, can answer while it is in progress.');
    const item = await this.prisma.cqcAssessmentItem.findFirst({ where: { id: itemId, assessmentId: id } });
    if (!item) throw new NotFoundException('That item is not part of this assessment.');
    if (dto.rating && dto.insufficientEvidence) throw new BadRequestException('Either give a rating or mark the evidence as insufficient, not both.');
    await this.prisma.cqcAssessmentItem.update({
      where: { id: itemId },
      data: { rating: (dto.insufficientEvidence ? null : dto.rating ?? null) as never, insufficientEvidence: !!dto.insufficientEvidence, comments: dto.comments?.trim() || null, respondedById: user.id, respondedAt: new Date() },
    });
    return this.get(user, id);
  }

  async submit(user: RequestUser, id: string): Promise<CqcAssessmentDetail> {
    const row = await this.requireVisible(user, id);
    if (!this.canRespond(user, row)) throw new ForbiddenException('Only the assessment lead, or someone who can edit compliance, can submit it.');
    const items = await this.itemViews(row);
    const unanswered = items.filter((item) => !item.rating && !item.insufficientEvidence);
    if (unanswered.length) throw new BadRequestException(`${unanswered.length} item${unanswered.length === 1 ? ' is' : 's are'} not answered yet. Give each a rating or mark its evidence as insufficient.`);
    const result = await this.compute(row, items);
    await this.prisma.cqcAssessment.update({
      where: { id },
      data: { status: 'PENDING_REVIEW', result: result as never, submittedById: user.id, submittedAt: new Date(), decisionComments: null, updatedBy: CreatorHelper.resolve(user) },
    });
    const approvers = (await this.access.usersWithPermission(user.organisationId, 'compliance:approve', row.careHomeId)).filter((person) => person !== user.id && person !== row.leadId);
    await this.notifications.notify(user.organisationId, approvers, { type: 'compliance.approval.requested', title: 'A CQC assessment needs your approval', body: row.name, link: '/compliance/approvals/', careHomeId: row.careHomeId });
    await this.audit.record(user, { action: 'cqc.assessment.submitted', entityType: 'CqcAssessment', entityId: id, careHomeId: row.careHomeId });
    return this.get(user, id);
  }

  async approve(user: RequestUser, id: string, dto: DecideAssessmentDto): Promise<CqcAssessmentDetail> {
    const row = await this.requirePending(user, id);
    const result = row.result as unknown as CqcAssessmentResult;
    // When the engine says a person must look closely, the approver has to say they did.
    if (result.requiresManualReview && !dto.comments?.trim()) throw new BadRequestException(`Add a comment before approving. A closer look is needed: ${result.reviewReasons.join(' ')}`);
    await this.prisma.cqcAssessment.update({
      where: { id },
      data: { status: 'APPROVED', approvedResult: row.result as never, overallRating: (result.overall.rating ?? null) as never, decidedById: user.id, decidedAt: new Date(), decisionComments: dto.comments?.trim() || null },
    });
    await this.notifications.notify(user.organisationId, [row.leadId, row.submittedById ?? ''], { type: 'cqc.assessment.approved', title: 'Your CQC assessment was approved', body: row.name, link: `/compliance/cqc/assessments/detail/?id=${id}`, careHomeId: row.careHomeId });
    await this.audit.record(user, { action: 'cqc.assessment.approved', entityType: 'CqcAssessment', entityId: id, careHomeId: row.careHomeId });
    return this.get(user, id);
  }

  async returnAssessment(user: RequestUser, id: string, dto: DecideAssessmentDto): Promise<CqcAssessmentDetail> {
    if (!dto.comments?.trim()) throw new BadRequestException('Explain what needs to change.');
    const row = await this.requirePending(user, id);
    await this.prisma.cqcAssessment.update({ where: { id }, data: { status: 'RETURNED', decidedById: user.id, decidedAt: new Date(), decisionComments: dto.comments.trim() } });
    await this.notifications.notify(user.organisationId, [row.leadId, row.submittedById ?? ''], { type: 'cqc.assessment.returned', title: 'Your CQC assessment was returned', body: dto.comments.trim(), link: `/compliance/cqc/assessments/detail/?id=${id}`, careHomeId: row.careHomeId });
    await this.audit.record(user, { action: 'cqc.assessment.returned', entityType: 'CqcAssessment', entityId: id, careHomeId: row.careHomeId });
    return this.get(user, id);
  }

  /** Assessments waiting for a decision from this person, for the shared approvals queue. */
  async pendingForQueue(user: RequestUser) {
    const rows = await this.prisma.cqcAssessment.findMany({
      where: { ...scopeToOrganisation(user.organisationId), ...this.access.homeFilter(user, 'compliance:approve', 'careHomeId'), status: 'PENDING_REVIEW' },
      orderBy: { submittedAt: 'desc' },
    });
    const summaries = await this.summaries(rows);
    return rows.map((row, index) => ({ row, summary: summaries[index], overall: (row.result as unknown as CqcAssessmentResult | null)?.overall.rating ?? null }));
  }

  // ── rules ──────────────────────────────────────────────────────────────────
  private canRespond(user: RequestUser, row: { status: string; leadId: string; careHomeId: string }) {
    return ['IN_PROGRESS', 'RETURNED'].includes(row.status) && (row.leadId === user.id || hasPermission(user.access, 'compliance:edit', row.careHomeId));
  }

  private canDecide(user: RequestUser, row: { status: string; leadId: string; submittedById: string | null; careHomeId: string }) {
    return row.status === 'PENDING_REVIEW' && hasPermission(user.access, 'compliance:approve', row.careHomeId) && user.id !== row.submittedById && user.id !== row.leadId;
  }

  private async requirePending(user: RequestUser, id: string) {
    const row = await this.requireVisible(user, id);
    this.access.assertHome(user, 'compliance:approve', row.careHomeId);
    if (row.status !== 'PENDING_REVIEW') throw new ConflictException('This assessment is not waiting for a decision.');
    if (user.id === row.submittedById || user.id === row.leadId) throw new ForbiddenException('An assessment must be approved by someone other than the person who led or submitted it.');
    return row;
  }

  private async requireVisible(user: RequestUser, id: string) {
    const row = await this.prisma.cqcAssessment.findFirst({ where: { ...scopeToOrganisation(user.organisationId, { id }), ...this.access.homeFilter(user, 'compliance:view', 'careHomeId') } });
    if (!row) throw new NotFoundException('Assessment not found.');
    return row;
  }

  // ── building the views ────────────────────────────────────────────────────
  private async summaries(rows: Array<Awaited<ReturnType<CqcAssessmentsService['requireVisible']>> & { items?: Array<{ rating: unknown; insufficientEvidence: boolean }> }>): Promise<CqcAssessmentSummary[]> {
    const homes = await this.prisma.careHome.findMany({ where: { id: { in: rows.map((row) => row.careHomeId) } }, select: { id: true, name: true } });
    const names = await this.names(rows.map((row) => row.leadId));
    const totals = await this.prisma.cqcAssessmentItem.groupBy({ by: ['assessmentId'], where: { assessmentId: { in: rows.map((row) => row.id) } }, _count: true });
    return rows.map((row) => ({
      id: row.id, reference: row.reference, name: row.name, careHomeId: row.careHomeId, careHomeName: homes.find((home) => home.id === row.careHomeId)?.name ?? '',
      frameworkKind: row.frameworkKind, frameworkVersion: row.frameworkVersion, domains: row.domains, periodStart: row.periodStart.toISOString(), periodEnd: row.periodEnd.toISOString(),
      leadId: row.leadId, leadName: names.get(row.leadId) ?? 'Unknown', type: row.type, status: row.status, rating: row.status === 'APPROVED' ? row.overallRating : null,
      itemsTotal: totals.find((entry) => entry.assessmentId === row.id)?._count ?? 0, itemsAnswered: (row.items ?? []).filter((item) => item.rating || item.insufficientEvidence).length,
      submittedAt: row.submittedAt?.toISOString() ?? null, decidedAt: row.decidedAt?.toISOString() ?? null,
    }));
  }

  private async itemViews(row: { id: string; organisationId: string; careHomeId: string }): Promise<CqcAssessmentItemView[]> {
    const items = await this.prisma.cqcAssessmentItem.findMany({ where: { assessmentId: row.id }, orderBy: [{ domain: 'asc' }, { sortOrder: 'asc' }] });
    const evidence = await this.evidenceCounts(row.organisationId, row.careHomeId, items);
    const statementIds = items.filter((item) => item.itemKind === 'STATEMENT').map((item) => item.sourceId);
    const kloeIds = items.filter((item) => item.itemKind === 'KLOE').map((item) => item.sourceId);
    const [statements, kloes] = await Promise.all([
      this.prisma.qualityStatement.findMany({ where: { id: { in: statementIds } }, select: { id: true, regulations: { select: { id: true, reference: true, title: true } } } }),
      this.prisma.kloe.findMany({ where: { id: { in: kloeIds } }, select: { id: true, regulations: { select: { id: true, reference: true, title: true } } } }),
    ]);
    const regulationsOf = new Map([...statements, ...kloes].map((entry) => [entry.id, entry.regulations]));
    return items.map((item) => ({
      id: item.id, itemKind: item.itemKind as 'STATEMENT' | 'KLOE', sourceId: item.sourceId, reference: item.reference, title: item.title, description: item.description, domain: item.domain,
      questions: (item.questions as unknown as string[]) ?? [], expectedOutcomes: item.expectedOutcomes, sourceVersion: item.sourceVersion, rating: item.rating as CqcRating | null,
      insufficientEvidence: item.insufficientEvidence, comments: item.comments, evidenceCount: evidence.get(item.sourceId) ?? 0, regulations: regulationsOf.get(item.sourceId) ?? [],
    }));
  }

  /** Verified, in-date evidence for each item: linked to it directly, or to a requirement that is mapped to it. */
  private async evidenceCounts(organisationId: string, careHomeId: string, items: Array<{ itemKind: string; sourceId: string }>): Promise<Map<string, number>> {
    const statementIds = items.filter((item) => item.itemKind === 'STATEMENT').map((item) => item.sourceId);
    const kloeIds = items.filter((item) => item.itemKind === 'KLOE').map((item) => item.sourceId);
    const requirements = await this.prisma.complianceRequirement.findMany({
      where: { organisationId, OR: [{ qualityStatements: { some: { id: { in: statementIds } } } }, { kloes: { some: { id: { in: kloeIds } } } }] },
      select: { id: true, qualityStatements: { select: { id: true } }, kloes: { select: { id: true } } },
    });
    const links = await this.prisma.evidenceLink.findMany({
      where: {
        organisationId,
        OR: [{ entityType: 'QualityStatement', entityId: { in: statementIds } }, { entityType: 'Kloe', entityId: { in: kloeIds } }, { entityType: 'ComplianceRequirement', entityId: { in: requirements.map((entry) => entry.id) } }],
        evidence: { deletedAt: null, verificationStatus: 'VERIFIED', OR: [{ careHomeId }, { careHomeId: null }], AND: [{ OR: [{ expiryDate: null }, { expiryDate: { gt: new Date() } }] }] },
      },
      select: { entityType: true, entityId: true, evidenceId: true },
    });
    const found = new Map<string, Set<string>>();
    const add = (sourceId: string, evidenceId: string) => found.set(sourceId, (found.get(sourceId) ?? new Set()).add(evidenceId));
    for (const link of links) {
      if (link.entityType === 'ComplianceRequirement') {
        const requirement = requirements.find((entry) => entry.id === link.entityId);
        for (const mapped of [...(requirement?.qualityStatements ?? []), ...(requirement?.kloes ?? [])]) add(mapped.id, link.evidenceId);
      } else add(link.entityId, link.evidenceId);
    }
    return new Map([...found.entries()].map(([sourceId, evidenceIds]) => [sourceId, evidenceIds.size]));
  }

  /** Failed critical or high-risk requirements, open serious actions, open serious incidents and overdue complaints, for each domain in this home. */
  private async concerns(organisationId: string, careHomeId: string): Promise<EngineConcerns> {
    const result = emptyConcerns();
    const failed = await this.prisma.complianceAssignment.findMany({
      where: { organisationId, careHomeId, status: 'NON_COMPLIANT', requirement: { isActive: true, deletedAt: null, riskLevel: { in: ['CRITICAL', 'HIGH'] }, NOT: { cqcDomains: { isEmpty: true } } } },
      select: { requirement: { select: { cqcDomains: true, riskLevel: true } } },
    });
    for (const entry of failed) for (const domain of entry.requirement.cqcDomains) result[domain][entry.requirement.riskLevel === 'CRITICAL' ? 'critical' : 'high']++;
    const actions = await this.prisma.correctiveAction.findMany({ where: { organisationId, careHomeId, deletedAt: null, sourceType: 'COMPLIANCE_REVIEW', priority: { in: ['CRITICAL', 'HIGH'] }, status: { notIn: [...OPEN_ACTION_STATUSES] as never[] } }, select: { sourceId: true, priority: true } });
    const reviews = await this.prisma.complianceReview.findMany({ where: { id: { in: actions.map((action) => action.sourceId ?? '') } }, select: { id: true, requirementId: true } });
    const requirements = await this.prisma.complianceRequirement.findMany({ where: { id: { in: reviews.map((review) => review.requirementId) } }, select: { id: true, cqcDomains: true } });
    for (const action of actions) {
      const requirementId = reviews.find((review) => review.id === action.sourceId)?.requirementId;
      for (const domain of requirements.find((entry) => entry.id === requirementId)?.cqcDomains ?? []) result[domain][action.priority === 'CRITICAL' ? 'critical' : 'high']++;
    }
    // Serious incidents and overdue complaints count too: incidents under Safe, complaints under Responsive.
    const incidents = await this.prisma.incident.findMany({ where: { organisationId, careHomeId, deletedAt: null, status: { not: 'CLOSED' }, severity: { in: ['CRITICAL', 'HIGH'] } }, select: { severity: true } });
    for (const incident of incidents) result['SAFE'][incident.severity === 'CRITICAL' ? 'critical' : 'high']++;
    const overdueComplaints = await this.prisma.complaint.count({ where: { organisationId, careHomeId, deletedAt: null, status: { notIn: ['RESOLVED', 'CLOSED'] }, responseDeadline: { lt: new Date() } } });
    result['RESPONSIVE'].high += overdueComplaints;
    return result;
  }

  private async compute(row: { organisationId: string; careHomeId: string; domains: CqcDomain[] }, items: CqcAssessmentItemView[]): Promise<CqcAssessmentResult> {
    const methodology = await this.methodology.active(row.organisationId);
    return rateAssessment({
      domains: row.domains, rules: methodology.rules, methodology: { version: methodology.version, name: methodology.name },
      items: items.map((item) => ({ domain: item.domain, rating: item.rating, insufficientEvidence: item.insufficientEvidence, evidenceCount: item.evidenceCount })),
      concerns: await this.concerns(row.organisationId, row.careHomeId),
    });
  }

  private async names(ids: Array<string | null>): Promise<Map<string, string>> {
    const unique = [...new Set(ids.filter((id): id is string => !!id))];
    const users = await this.prisma.user.findMany({ where: { id: { in: unique } }, select: { id: true, displayName: true } });
    return new Map(users.map((entry) => [entry.id, entry.displayName]));
  }
}
