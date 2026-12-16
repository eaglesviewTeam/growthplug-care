import { BadRequestException, ConflictException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { randomUUID } from 'crypto';
import { PrismaService } from '@growthplug-care/db';
import {
  CQC_DOMAINS,
  MOCK_INSPECTION_CATEGORIES,
  hasPermission,
  type AssessableItem,
  type CqcAssessmentDetail,
  type CqcAssessmentResult,
  type CqcAssessmentSummary,
  type CqcDomain,
  type InspectionRecurrence,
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
import { CqcAssessmentViewsService } from './cqc-assessment-views.service';
import { CqcMethodologyService } from './cqc-methodology.service';
import { AssessmentQueryDto, StartAssessmentDto } from './dto/cqc-assessment.dto';
import { canDecide, canRespond, canReturn, canReview, canSubmit, occurrenceDate, teamProblem } from './helpers/inspection-rules.helper';
import type { CqcAssessmentRow } from './interfaces/cqc-assessment-row.interface';

const REFERENCE_PREFIX = 'CQCA';
const DETAIL_LINK = (id: string) => `/compliance/cqc/assessments/detail/?id=${id}`;

/**
 * Inspections (formerly assessments) of one care home against one or more frameworks. Setting one up copies the chosen
 * framework items in, so later changes to the framework never alter it. This service sets inspections up and reads
 * them; answering and the review then approval steps are in the workflow service.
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
    private readonly views: CqcAssessmentViewsService,
  ) {}

  async list(user: RequestUser, query: AssessmentQueryDto): Promise<Paginated<CqcAssessmentSummary>> {
    const where = {
      ...scopeToOrganisation(user.organisationId),
      ...this.access.homeFilter(user, 'compliance:view', 'careHomeId'),
      ...(query.careHomeId ? { careHomeId: query.careHomeId } : {}),
      ...(query.assessmentStatus ? { status: query.assessmentStatus as never } : {}),
      ...(query.assessmentType ? { type: query.assessmentType as never } : {}),
      ...(query.group === 'EXTERNAL' ? { category: 'EXTERNAL' as const } : query.group === 'MOCK' ? { category: { in: [...MOCK_INSPECTION_CATEGORIES] as never[] } } : {}),
      ...searchFilter(query.search, ['name', 'reference']),
    };
    const [rows, total] = await Promise.all([
      this.prisma.cqcAssessment.findMany({ where, orderBy: [{ periodStart: 'desc' }, { createdAt: 'desc' }], skip: query.skip, take: query.limit }),
      this.prisma.cqcAssessment.count({ where }),
    ]);
    return Pagination.of(await this.views.summaries(rows), total, query) as unknown as Paginated<CqcAssessmentSummary>;
  }

  async get(user: RequestUser, id: string): Promise<CqcAssessmentDetail> {
    const row = await this.requireVisible(user, id);
    const active = await this.methodology.active(row.organisationId);
    const items = await this.views.items(row, active.rules);
    const [summary] = await this.views.summaries([row]);
    const names = await this.views.names([row.submittedById, row.decidedById, row.reviewedById, row.reviewerId, row.approverId, ...row.memberIds]);
    const result = row.status === 'APPROVED' ? (row.approvedResult as unknown as CqcAssessmentResult) : ['PENDING_REVIEW', 'PENDING_APPROVAL'].includes(row.status) ? (row.result as unknown as CqcAssessmentResult) : await this.views.compute(row, items, active.rules, active);
    const [relatedAction, connected, connectedOutcome] = await Promise.all([
      row.relatedActionId ? this.prisma.correctiveAction.findFirst({ where: { id: row.relatedActionId, organisationId: row.organisationId }, select: { id: true, reference: true, title: true } }) : null,
      row.connectedAssessmentId ? this.prisma.cqcAssessment.findFirst({ where: { id: row.connectedAssessmentId, organisationId: row.organisationId }, select: { id: true, reference: true, name: true } }) : null,
      row.connectedOutcomeId ? this.prisma.inspectionOutcome.findFirst({ where: { id: row.connectedOutcomeId, organisationId: row.organisationId }, select: { id: true, reference: true, inspectorBody: true, inspectedAt: true } }) : null,
    ]);
    const person = (personId: string | null) => (personId ? { id: personId, name: names.get(personId) ?? 'Unknown' } : null);
    return {
      ...summary,
      items,
      result,
      approvedResult: (row.approvedResult as unknown as CqcAssessmentResult) ?? null,
      decisionComments: row.decisionComments,
      reviewComments: row.reviewComments,
      decidedByName: row.decidedById ? names.get(row.decidedById) ?? null : null,
      submittedByName: row.submittedById ? names.get(row.submittedById) ?? null : null,
      reviewedByName: row.reviewedById ? names.get(row.reviewedById) ?? null : null,
      members: row.memberIds.map((memberId) => ({ id: memberId, name: names.get(memberId) ?? 'Unknown' })),
      reviewer: person(row.reviewerId),
      approver: person(row.approverId),
      externalBody: row.externalBody,
      relatedAction, connectedAssessment: connected,
      connectedOutcome: connectedOutcome ? { id: connectedOutcome.id, reference: connectedOutcome.reference, name: `${connectedOutcome.inspectorBody} inspection, ${connectedOutcome.inspectedAt.toISOString().slice(0, 10)}` } : null,
      recurrence: (row.recurrence as unknown as InspectionRecurrence) ?? null,
      scoring: active.rules.scoring,
      can: {
        respond: canRespond(user, row), submit: canSubmit(user, row), review: canReview(user, row), decide: canDecide(user, row) || canReturn(user, row),
        start: row.status === 'DRAFT' && (row.leadId === user.id || hasPermission(user.access, 'compliance:create', row.careHomeId)),
        duplicate: hasPermission(user.access, 'compliance:create', row.careHomeId),
        raiseActions: row.status === 'APPROVED' && row.type !== 'ONE_OFF_TRIAL' && hasPermission(user.access, 'correctiveAction:create', row.careHomeId),
      },
    };
  }

  /** The published items of the chosen frameworks, offered under "Assess against" when setting up an inspection. */
  async assessableItems(user: RequestUser, frameworkIds: string[]): Promise<AssessableItem[]> {
    const frameworks = await this.prisma.assessmentFramework.findMany({ where: scopeToOrganisation(user.organisationId, { id: { in: frameworkIds }, isActive: true }), select: { id: true, name: true } });
    const published = { organisationId: user.organisationId, frameworkId: { in: frameworks.map((entry) => entry.id) }, status: 'PUBLISHED' as const, isActive: true };
    const [statements, kloes] = await Promise.all([
      this.prisma.qualityStatement.findMany({ where: published, orderBy: [{ sortOrder: 'asc' }, { reference: 'asc' }] }),
      this.prisma.kloe.findMany({ where: published, orderBy: [{ sortOrder: 'asc' }, { reference: 'asc' }] }),
    ]);
    const frameworkName = (id: string) => frameworks.find((entry) => entry.id === id)?.name ?? '';
    const questionCount = (value: unknown) => (Array.isArray(value) ? value.length : 0);
    return [
      ...statements.map((entry) => ({ id: entry.id, frameworkId: entry.frameworkId, frameworkName: frameworkName(entry.frameworkId), itemKind: 'STATEMENT' as const, reference: entry.reference, title: entry.title, domains: entry.domains.length ? entry.domains : [entry.domain], questionCount: questionCount(entry.assessmentQuestions) })),
      ...kloes.map((entry) => ({ id: entry.id, frameworkId: entry.frameworkId, frameworkName: frameworkName(entry.frameworkId), itemKind: 'KLOE' as const, reference: entry.reference, title: entry.question, domains: entry.domains.length ? entry.domains : [entry.domain], questionCount: questionCount(entry.assessmentQuestions) })),
    ];
  }

  /**
   * Sets up an inspection. A periodic one with a repeat rule also makes its later copies now, as drafts dated by the
   * rule; each copy takes the framework's wording when it is started, so it uses the version current at that time.
   */
  async start(user: RequestUser, dto: StartAssessmentDto): Promise<CqcAssessmentDetail> {
    this.access.assertHome(user, 'compliance:create', dto.careHomeId);
    const periodStart = new Date(dto.periodStart);
    const periodEnd = new Date(dto.periodEnd);
    if (periodEnd < periodStart) throw new BadRequestException('The inspection period ends before it starts.');
    const isTrial = dto.type === 'ONE_OFF_TRIAL';
    const team = { leadId: dto.leadId, memberIds: (dto.memberIds ?? []).filter((id) => id !== dto.leadId), reviewerId: isTrial ? null : dto.reviewerId ?? null, approverId: isTrial ? null : dto.approverId ?? null };
    const problem = teamProblem(dto.type, team);
    if (problem) throw new BadRequestException(problem);
    await this.assertTeam(user, dto.careHomeId, team);
    if (dto.type === 'FOLLOW_UP' && !dto.relatedActionId) throw new BadRequestException('Choose the action this follow-up inspection responds to.');
    if (dto.relatedActionId && !(await this.prisma.correctiveAction.findFirst({ where: { id: dto.relatedActionId, organisationId: user.organisationId, deletedAt: null } }))) throw new BadRequestException('That action was not found.');
    if (dto.connectedOutcomeId && !(await this.prisma.inspectionOutcome.findFirst({ where: { id: dto.connectedOutcomeId, organisationId: user.organisationId, careHomeId: dto.careHomeId, deletedAt: null } }))) throw new BadRequestException('The official inspection was not found for this care home.');
    if (dto.connectedAssessmentId && !(await this.prisma.cqcAssessment.findFirst({ where: { id: dto.connectedAssessmentId, organisationId: user.organisationId } }))) throw new BadRequestException('The connected inspection was not found.');
    if (dto.recurrence && dto.type !== 'PERIODIC') throw new BadRequestException('Only a periodic inspection repeats.');

    const domains = (dto.domains?.length ? dto.domains : [...CQC_DOMAINS]) as CqcDomain[];
    const config = { frameworkIds: dto.frameworkIds, selectedItemIds: dto.itemIds ?? [], domains };
    const sources = await this.sourceItems(user.organisationId, config);
    if (!sources.items.length) throw new BadRequestException('There is nothing published to inspect against in those frameworks and domains. Publish some items first, or choose others.');

    const seriesId = dto.recurrence ? randomUUID() : null;
    const occurrences = dto.recurrence?.occurrences ?? 1;
    const length = periodEnd.getTime() - periodStart.getTime();
    let firstId = '';
    for (let step = 0; step < occurrences; step++) {
      const start = dto.recurrence ? occurrenceDate(periodStart, dto.recurrence as InspectionRecurrence, step) : periodStart;
      const isFirst = step === 0;
      const created = await this.prisma.cqcAssessment.create({
        data: {
          organisationId: user.organisationId, reference: await this.references.next(user.organisationId, REFERENCE_PREFIX), name: dto.name.trim(), careHomeId: dto.careHomeId,
          frameworkId: dto.frameworkIds[0], frameworkIds: dto.frameworkIds, selectedItemIds: config.selectedItemIds, frameworkKind: sources.frameworkKind, frameworkVersion: sources.versionLabel,
          domains: domains as never, periodStart: start, periodEnd: new Date(start.getTime() + length), type: dto.type as never, category: dto.category as never,
          ...team, relatedActionId: dto.relatedActionId ?? null, connectedAssessmentId: dto.connectedAssessmentId ?? null, connectedOutcomeId: dto.connectedOutcomeId ?? null, externalBody: dto.externalBody?.trim() || null,
          seriesId, recurrence: (dto.recurrence ?? undefined) as never, status: isFirst ? 'IN_PROGRESS' : 'DRAFT', createdBy: CreatorHelper.resolve(user),
          items: isFirst ? { create: sources.items } : undefined,
        },
      });
      if (isFirst) firstId = created.id;
    }
    const others = [team.leadId, ...team.memberIds].filter((personId) => personId !== user.id);
    await this.notifications.notify(user.organisationId, others, { type: 'cqc.assessment.assigned', title: 'You are on an inspection team', body: dto.name, link: DETAIL_LINK(firstId), careHomeId: dto.careHomeId });
    await this.audit.record(user, { action: 'cqc.assessment.started', entityType: 'CqcAssessment', entityId: firstId, careHomeId: dto.careHomeId, metadata: { occurrences } });
    return this.get(user, firstId);
  }

  /** Starts a scheduled repeat: the framework items are copied in as they stand today. */
  async startScheduled(user: RequestUser, id: string): Promise<CqcAssessmentDetail> {
    const row = await this.requireVisible(user, id);
    if (row.status !== 'DRAFT') throw new ConflictException('This inspection has already started.');
    if (row.leadId !== user.id && !hasPermission(user.access, 'compliance:create', row.careHomeId)) throw new ForbiddenException('Only the lead, or someone who can set up inspections, can start it.');
    const sources = await this.sourceItems(row.organisationId, { frameworkIds: row.frameworkIds.length ? row.frameworkIds : [row.frameworkId], selectedItemIds: row.selectedItemIds, domains: row.domains });
    if (!sources.items.length) throw new BadRequestException('There is nothing published to inspect against any more. Publish the framework items first.');
    await this.prisma.$transaction([
      this.prisma.cqcAssessmentItem.deleteMany({ where: { assessmentId: id } }),
      this.prisma.cqcAssessment.update({ where: { id }, data: { status: 'IN_PROGRESS', frameworkKind: sources.frameworkKind, frameworkVersion: sources.versionLabel, items: { create: sources.items }, updatedBy: CreatorHelper.resolve(user) } }),
    ]);
    await this.audit.record(user, { action: 'cqc.assessment.scheduledStarted', entityType: 'CqcAssessment', entityId: id, careHomeId: row.careHomeId });
    return this.get(user, id);
  }

  /** A copy with every answer, comment, rating and attachment, ready to work on again. */
  async duplicate(user: RequestUser, id: string): Promise<CqcAssessmentDetail> {
    const row = await this.requireVisible(user, id);
    this.access.assertHome(user, 'compliance:create', row.careHomeId);
    const items = await this.prisma.cqcAssessmentItem.findMany({ where: { assessmentId: id }, orderBy: { sortOrder: 'asc' } });
    const status = row.status === 'DRAFT' ? 'DRAFT' : 'IN_PROGRESS';
    const created = await this.prisma.cqcAssessment.create({
      data: {
        organisationId: row.organisationId, reference: await this.references.next(user.organisationId, REFERENCE_PREFIX), name: `Copy of ${row.name}`.slice(0, 160), careHomeId: row.careHomeId,
        frameworkId: row.frameworkId, frameworkIds: row.frameworkIds, selectedItemIds: row.selectedItemIds, frameworkKind: row.frameworkKind, frameworkVersion: row.frameworkVersion,
        domains: row.domains, periodStart: row.periodStart, periodEnd: row.periodEnd, type: row.type, category: row.category, leadId: row.leadId, memberIds: row.memberIds,
        reviewerId: row.reviewerId, approverId: row.approverId, relatedActionId: row.relatedActionId, connectedAssessmentId: row.id, externalBody: row.externalBody,
        status, createdBy: CreatorHelper.resolve(user),
        items: {
          create: items.map(({ id: _id, assessmentId: _assessment, actionId: _action, ...item }) => ({ ...item, questions: item.questions as never, answers: item.answers as never })),
        },
      },
    });
    await this.audit.record(user, { action: 'cqc.assessment.duplicated', entityType: 'CqcAssessment', entityId: created.id, careHomeId: row.careHomeId, metadata: { from: row.reference } });
    return this.get(user, created.id);
  }

  async requireVisible(user: RequestUser, id: string): Promise<CqcAssessmentRow> {
    const row = await this.prisma.cqcAssessment.findFirst({ where: { ...scopeToOrganisation(user.organisationId, { id }), ...this.access.homeFilter(user, 'compliance:view', 'careHomeId') } });
    // Team members always see the inspection they are on, even without compliance:view in the home.
    const asTeam = row ?? await this.prisma.cqcAssessment.findFirst({ where: { ...scopeToOrganisation(user.organisationId, { id }), OR: [{ leadId: user.id }, { memberIds: { has: user.id } }, { reviewerId: user.id }, { approverId: user.id }] } });
    if (!asTeam) throw new NotFoundException('Inspection not found.');
    return asTeam;
  }

  // ── helpers ───────────────────────────────────────────────────────────────
  /** The framework items to copy in, in the order the frameworks show them. */
  private async sourceItems(organisationId: string, config: { frameworkIds: string[]; selectedItemIds: string[]; domains: CqcDomain[] }) {
    const frameworks = await this.prisma.assessmentFramework.findMany({ where: { organisationId, id: { in: config.frameworkIds }, isActive: true }, select: { id: true, name: true } });
    if (frameworks.length !== new Set(config.frameworkIds).size) throw new BadRequestException('One of the chosen frameworks was not found or is archived.');
    const where = {
      organisationId, frameworkId: { in: config.frameworkIds }, status: 'PUBLISHED' as const, isActive: true, domains: { hasSome: config.domains as never[] },
      ...(config.selectedItemIds.length ? { id: { in: config.selectedItemIds } } : {}),
    };
    const [statements, kloes] = await Promise.all([
      this.prisma.qualityStatement.findMany({ where, orderBy: [{ sortOrder: 'asc' }, { reference: 'asc' }] }),
      this.prisma.kloe.findMany({ where, orderBy: [{ sortOrder: 'asc' }, { reference: 'asc' }] }),
    ]);
    const order = (frameworkId: string) => config.frameworkIds.indexOf(frameworkId);
    const items = [
      ...statements.map((entry) => ({ framework: order(entry.frameworkId), entry, itemKind: 'STATEMENT', title: entry.title })),
      ...kloes.map((entry) => ({ framework: order(entry.frameworkId), entry, itemKind: 'KLOE', title: entry.question })),
    ]
      .sort((left, right) => left.framework - right.framework || left.entry.sortOrder - right.entry.sortOrder)
      .map(({ entry, itemKind, title }, index) => ({
        itemKind, sourceId: entry.id, reference: entry.reference, title, description: entry.description, domain: entry.domain, domains: entry.domains.length ? entry.domains : [entry.domain],
        questions: entry.assessmentQuestions as never, expectedOutcomes: entry.expectedOutcomes, evidenceRequirements: entry.evidenceRequirements, breachIndicators: entry.breachIndicators,
        sourceVersion: entry.version, sortOrder: index,
      }));
    const names = config.frameworkIds.map((id) => frameworks.find((entry) => entry.id === id)?.name ?? '');
    return {
      items,
      frameworkKind: (kloes.length && !statements.length ? 'KLOES' : 'QUALITY_STATEMENTS') as never,
      versionLabel: `${names.join(' + ')}, ${items.length} item${items.length === 1 ? '' : 's'}, ${new Date().toISOString().slice(0, 10)}`,
    };
  }

  /** Every person must be active in the organisation; the reviewer must be able to see the home and the approver to approve in it. */
  private async assertTeam(user: RequestUser, careHomeId: string, team: { leadId: string; memberIds: string[]; reviewerId: string | null; approverId: string | null }) {
    const ids = [team.leadId, ...team.memberIds, team.reviewerId, team.approverId].filter((id): id is string => !!id);
    const active = await this.prisma.user.count({ where: { id: { in: ids }, organisationId: user.organisationId, accountStatus: 'ACTIVE' } });
    if (active !== new Set(ids).size) throw new BadRequestException('Everyone on the inspection team must be an active member of your organisation.');
    if (team.reviewerId && !(await this.access.usersWithPermission(user.organisationId, 'compliance:view', careHomeId)).includes(team.reviewerId)) throw new BadRequestException('The reviewer cannot see compliance for this home. Choose someone who can.');
    if (team.approverId && !(await this.access.usersWithPermission(user.organisationId, 'compliance:approve', careHomeId)).includes(team.approverId)) throw new BadRequestException('The approver cannot approve compliance for this home. Choose someone who can.');
  }
}
