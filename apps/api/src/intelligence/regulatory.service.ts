import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '@growthplug-care/db';
import { startOfUtcDay } from '@growthplug-care/shared-utils';
import {
  REGULATORY_STATUSES,
  type Paginated,
  type RegulatoryAffectedRequirement,
  type RegulatoryImportResult,
  type RegulatoryUpdateDetail,
  type RegulatoryUpdateSummary,
  type RequestUser,
} from '@growthplug-care/shared-types';
import { AccessService } from '../access/access.service';
import { ActionsService } from '../actions/actions.service';
import { ActivityService } from '../activity/activity.service';
import { AuditService } from '../audit/audit.service';
import { Pagination } from '../common/dto/pagination.dto';
import { CreatorHelper } from '../common/helpers/creator.helper';
import { enumFilter, scopeToOrganisation, searchFilter } from '../common/helpers/organisation-scope.helper';
import { NotificationsService } from '../notifications/notifications.service';
import { TasksService } from '../tasks/tasks.service';
import { IntelligenceAiService } from './ai/intelligence-ai.service';
import { EFFECTIVE_SOON_DAYS, REGULATORY_ENTITY, REGULATORY_IMPORT_MAX_ROWS, REGULATORY_REMINDER_TYPE } from './constants/intelligence.constants';
import type { ListRegulatoryDto, RaiseRegulatoryActionsDto, SaveRegulatoryUpdateDto, SetRegulatoryStatusDto, UpdateRegulatoryUpdateDto } from './dto/intelligence.dto';
import { coverage, tokenSet } from './helpers/text-similarity.helper';
import { REGULATORY_SYSTEM_PROMPT, regulatoryUserMessage } from './helpers/prompt.helper';
import { canMoveRegulatoryStatus, describeImpact, matchRequirements, parseRegulatoryImport, scoreRequirement, validateRegulatoryAssistance, type ImpactRequirement } from './helpers/regulatory-impact.helper';

const DAY = 86_400_000;
const ANALYSED_PREFIX = 'Impact analysed (';
const REVIEW_TASK_DUE_DAYS = 14;
const MAX_ACTIONS_PER_REQUEST = 20;
const OFFERED_TO_MODEL = 40;

/** Regulatory updates are typed in or pasted by people. Nothing is fetched from the internet. */
@Injectable()
export class RegulatoryService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly access: AccessService,
    private readonly audit: AuditService,
    private readonly activity: ActivityService,
    private readonly ai: IntelligenceAiService,
    private readonly tasks: TasksService,
    private readonly notifications: NotificationsService,
    private readonly actions: ActionsService,
  ) {}

  async list(user: RequestUser, query: ListRegulatoryDto): Promise<Paginated<RegulatoryUpdateSummary>> {
    const soon = new Date(startOfUtcDay().getTime() + EFFECTIVE_SOON_DAYS * DAY);
    const where = {
      ...scopeToOrganisation(user.organisationId),
      ...enumFilter(query.status, REGULATORY_STATUSES, 'status'),
      ...searchFilter(query.search, ['title', 'source', 'summary']),
      ...(query.effectiveSoon === 'true' ? { effectiveDate: { lte: soon }, status: { in: ['NEW', 'REVIEWED'] as never[] } } : {}),
    };
    const [rows, total] = await Promise.all([
      this.prisma.regulatoryUpdate.findMany({ where, orderBy: [{ createdAt: 'desc' }], skip: query.skip, take: query.limit }),
      this.prisma.regulatoryUpdate.count({ where }),
    ]);
    return Pagination.of(rows.map((row) => this.toSummary(row)), total, query) as unknown as Paginated<RegulatoryUpdateSummary>;
  }

  async get(user: RequestUser, id: string): Promise<RegulatoryUpdateDetail> {
    return this.detail(await this.require(user, id));
  }

  async create(user: RequestUser, dto: SaveRegulatoryUpdateDto): Promise<RegulatoryUpdateDetail> {
    const row = await this.insert(user, dto);
    await this.audit.record(user, { action: 'intelligence.regulatory.created', entityType: REGULATORY_ENTITY, entityId: row.id });
    return this.detail(row);
  }

  /** Pasted JSON or CSV: every valid row is created, every bad row is reported with its number. Rows already present (same title and source) are skipped. */
  async importRows(user: RequestUser, format: 'json' | 'csv', content: string): Promise<RegulatoryImportResult> {
    const { rows, errors } = parseRegulatoryImport(format, content);
    if (rows.length + errors.length > REGULATORY_IMPORT_MAX_ROWS) throw new BadRequestException(`Import at most ${REGULATORY_IMPORT_MAX_ROWS} updates at a time.`);
    let created = 0;
    let skipped = 0;
    for (const { value } of rows) {
      const duplicate = await this.prisma.regulatoryUpdate.findFirst({ where: scopeToOrganisation(user.organisationId, { title: { equals: value.title, mode: 'insensitive' }, source: { equals: value.source, mode: 'insensitive' } }), select: { id: true } });
      if (duplicate) { skipped++; continue; }
      await this.insert(user, value);
      created++;
    }
    await this.audit.record(user, { action: 'intelligence.regulatory.imported', entityType: REGULATORY_ENTITY, metadata: { created, skipped, errors: errors.length } });
    return { created, skipped, errors };
  }

  async update(user: RequestUser, id: string, dto: UpdateRegulatoryUpdateDto): Promise<RegulatoryUpdateDetail> {
    await this.require(user, id);
    const row = await this.prisma.regulatoryUpdate.update({
      where: { id },
      data: {
        title: dto.title?.trim(),
        source: dto.source?.trim(),
        sourceUrl: dto.sourceUrl === undefined ? undefined : dto.sourceUrl.trim() || null,
        summary: dto.summary?.trim(),
        body: dto.body === undefined ? undefined : dto.body.trim() || null,
        publishedAt: dto.publishedAt ? new Date(dto.publishedAt) : undefined,
        effectiveDate: dto.effectiveDate ? new Date(dto.effectiveDate) : undefined,
        updatedBy: CreatorHelper.resolve(user),
      },
    });
    await this.audit.record(user, { action: 'intelligence.regulatory.updated', entityType: REGULATORY_ENTITY, entityId: id });
    return this.detail(row);
  }

  /** Works out which requirements the update may affect. The model may add references and write the summary, but only from the list it was shown. */
  async analyse(user: RequestUser, id: string): Promise<RegulatoryUpdateDetail> {
    const row = await this.require(user, id);
    const requirements = await this.impactRequirements(user.organisationId);
    const matches = matchRequirements(row, requirements);
    const ids = new Set(matches.map((match) => match.requirementId));
    let summary: string | null = null;
    let provider = 'rules';

    if (this.ai.enabled) {
      const words = tokenSet(row.title, row.summary, row.body);
      const offered = requirements
        .map((requirement) => ({ requirement, score: coverage(words, tokenSet(requirement.title, requirement.categoryName)).score }))
        .sort((left, right) => right.score - left.score)
        .slice(0, OFFERED_TO_MODEL)
        .map((entry) => entry.requirement);
      const assistance = await this.ai.completeJson({
        system: REGULATORY_SYSTEM_PROMPT,
        user: regulatoryUserMessage(row, offered.map((requirement) => ({ reference: requirement.reference, title: requirement.title }))),
        validate: (raw) => validateRegulatoryAssistance(raw, offered.map((requirement) => requirement.reference)),
        maxTokens: 1200,
      });
      if (assistance) {
        for (const reference of assistance.value.requirementReferences) {
          const found = offered.find((requirement) => requirement.reference === reference);
          if (found) ids.add(found.id);
        }
        summary = assistance.value.summary;
        provider = assistance.label;
      }
    }

    const homeCount = requirements.filter((requirement) => ids.has(requirement.id)).reduce((total, requirement) => total + requirement.assignmentCount, 0);
    const updated = await this.prisma.regulatoryUpdate.update({
      where: { id },
      data: { affectedRequirementIds: [...ids], impactSummary: summary ?? describeImpact(row, ids.size, homeCount), updatedBy: CreatorHelper.resolve(user) },
    });
    await this.activity.add(user, user.organisationId, REGULATORY_ENTITY, id, `${ANALYSED_PREFIX}${provider}): ${ids.size} requirements may be affected.`, 'SYSTEM');
    return this.detail(updated);
  }

  async setStatus(user: RequestUser, id: string, dto: SetRegulatoryStatusDto): Promise<RegulatoryUpdateDetail> {
    const row = await this.require(user, id);
    if (!canMoveRegulatoryStatus(row.status, dto.status)) throw new ConflictException(`An update that is ${row.status.toLowerCase()} cannot be marked ${dto.status.toLowerCase()}.`);
    const reviewed = dto.status !== 'NEW';
    const updated = await this.prisma.regulatoryUpdate.update({
      where: { id },
      data: { status: dto.status as never, reviewedById: reviewed ? user.id : null, reviewedAt: reviewed ? new Date() : null, updatedBy: CreatorHelper.resolve(user) },
    });
    await this.activity.add(user, user.organisationId, REGULATORY_ENTITY, id, `Marked ${dto.status.toLowerCase()}${dto.comments?.trim() ? `: ${dto.comments.trim()}` : ''}`, 'STATUS_CHANGE');
    await this.audit.record(user, { action: 'intelligence.regulatory.status', entityType: REGULATORY_ENTITY, entityId: id, metadata: { from: row.status, to: dto.status } });
    return this.detail(updated);
  }

  /** One review task per owner of each affected requirement's assignments, never repeated for the same update. */
  async createReviewTasks(user: RequestUser, id: string): Promise<{ created: number }> {
    const row = await this.require(user, id);
    if (!row.affectedRequirementIds.length) throw new BadRequestException('Analyse the update first so there are requirements to review.');
    const assignments = await this.prisma.complianceAssignment.findMany({
      where: { organisationId: user.organisationId, requirementId: { in: row.affectedRequirementIds } },
      include: { requirement: { select: { reference: true, ownerId: true } } },
      take: 500,
    });
    let created = 0;
    const notified = new Set<string>();
    for (const assignment of assignments) {
      const assigneeId = assignment.ownerId ?? assignment.requirement.ownerId;
      if (!assigneeId) continue;
      const title = `Check requirement ${assignment.requirement.reference} against: ${row.title}`.slice(0, 200);
      const existing = await this.prisma.task.findFirst({ where: { organisationId: user.organisationId, assigneeId, sourceType: 'ComplianceAssignment', sourceId: assignment.id, title, status: { in: ['OPEN', 'IN_PROGRESS'] } }, select: { id: true } });
      if (existing) continue;
      await this.tasks.createRecord(user.organisationId, {
        type: 'GENERAL', title, description: `Regulatory update from ${row.source}`, careHomeId: assignment.careHomeId, assigneeId,
        dueDate: new Date(startOfUtcDay().getTime() + REVIEW_TASK_DUE_DAYS * DAY), sourceType: 'ComplianceAssignment', sourceId: assignment.id,
      }, user);
      created++;
      if (!notified.has(assigneeId)) {
        notified.add(assigneeId);
        await this.notifications.notify(user.organisationId, [assigneeId], { type: REGULATORY_REMINDER_TYPE, title: 'A regulatory update may affect a requirement you own', link: `/compliance/detail/?id=${assignment.id}` });
      }
    }
    await this.activity.add(user, user.organisationId, REGULATORY_ENTITY, id, `${created} review tasks created.`, 'SYSTEM');
    await this.audit.record(user, { action: 'intelligence.regulatory.tasks', entityType: REGULATORY_ENTITY, entityId: id, metadata: { created } });
    return { created };
  }

  /** One corrective action per chosen requirement in each home it is assigned to and the person may raise actions for. */
  async raiseActions(user: RequestUser, id: string, dto: RaiseRegulatoryActionsDto): Promise<{ created: number }> {
    const row = await this.require(user, id);
    const chosen = dto.requirementIds.filter((requirementId) => row.affectedRequirementIds.includes(requirementId));
    if (!chosen.length) throw new BadRequestException('Choose requirements this update may affect.');
    const assignments = await this.prisma.complianceAssignment.findMany({
      where: { organisationId: user.organisationId, requirementId: { in: chosen }, ...(dto.careHomeId ? { careHomeId: dto.careHomeId } : {}) },
      include: { requirement: { select: { reference: true, title: true } } },
      take: 200,
    });
    let created = 0;
    for (const assignment of assignments) {
      if (created >= MAX_ACTIONS_PER_REQUEST) break;
      if (!user.access.organisation.includes('correctiveAction:create') && !(user.access.homes[assignment.careHomeId] ?? []).includes('correctiveAction:create')) continue;
      await this.actions.create(user, {
        careHomeId: assignment.careHomeId,
        title: `Review ${assignment.requirement.reference} after regulatory update`.slice(0, 160),
        description: `Regulatory update "${row.title}" (${row.source}) may affect requirement ${assignment.requirement.reference}: ${assignment.requirement.title}. Check whether the requirement, evidence or procedures need to change.`,
        priority: 'MEDIUM',
      });
      created++;
    }
    if (!created) throw new BadRequestException('No actions could be raised: you may not raise actions for the homes these requirements are assigned to.');
    await this.activity.add(user, user.organisationId, REGULATORY_ENTITY, id, `${created} corrective actions raised.`, 'SYSTEM');
    await this.audit.record(user, { action: 'intelligence.regulatory.actions', entityType: REGULATORY_ENTITY, entityId: id, metadata: { created } });
    return { created };
  }

  async newCount(user: RequestUser): Promise<number> {
    return this.prisma.regulatoryUpdate.count({ where: scopeToOrganisation(user.organisationId, { status: 'NEW' }) });
  }

  // ── helpers ───────────────────────────────────────────────────────────────
  private async insert(user: RequestUser, dto: SaveRegulatoryUpdateDto | { title: string; source: string; sourceUrl?: string; summary: string; body?: string; publishedAt?: string; effectiveDate?: string }) {
    return this.prisma.regulatoryUpdate.create({
      data: {
        organisationId: user.organisationId as string,
        title: dto.title.trim(),
        source: dto.source.trim(),
        sourceUrl: dto.sourceUrl?.trim() || null,
        summary: dto.summary.trim(),
        body: dto.body?.trim() || null,
        publishedAt: dto.publishedAt ? new Date(dto.publishedAt) : null,
        effectiveDate: dto.effectiveDate ? new Date(dto.effectiveDate) : null,
        createdBy: CreatorHelper.resolve(user),
      },
    });
  }

  private async require(user: RequestUser, id: string) {
    const row = await this.prisma.regulatoryUpdate.findFirst({ where: scopeToOrganisation(user.organisationId, { id }) });
    if (!row) throw new NotFoundException('Regulatory update not found.');
    return row;
  }

  private async impactRequirements(organisationId: string): Promise<Array<ImpactRequirement & { ownerId: string | null }>> {
    const [requirements, counts] = await Promise.all([
      this.prisma.complianceRequirement.findMany({
        where: { organisationId, isActive: true },
        select: { id: true, reference: true, title: true, description: true, sourceReference: true, requirementReference: true, ownerId: true, category: { select: { name: true } } },
        take: 2000,
      }),
      this.prisma.complianceAssignment.groupBy({ by: ['requirementId'], where: { organisationId }, _count: { _all: true } }),
    ]);
    const assignmentCount = new Map(counts.map((entry) => [entry.requirementId, entry._count._all]));
    return requirements.map((row) => ({ id: row.id, reference: row.reference, title: row.title, description: row.description, sourceReference: row.sourceReference, requirementReference: row.requirementReference, categoryName: row.category.name, assignmentCount: assignmentCount.get(row.id) ?? 0, ownerId: row.ownerId }));
  }

  private toSummary(row: { id: string; title: string; source: string; sourceUrl: string | null; summary: string; publishedAt: Date | null; effectiveDate: Date | null; status: string; affectedRequirementIds: string[]; createdAt: Date }): RegulatoryUpdateSummary {
    const today = startOfUtcDay();
    return {
      id: row.id,
      title: row.title,
      source: row.source,
      sourceUrl: row.sourceUrl,
      summary: row.summary,
      publishedAt: row.publishedAt?.toISOString() ?? null,
      effectiveDate: row.effectiveDate?.toISOString() ?? null,
      status: row.status as RegulatoryUpdateSummary['status'],
      affectedCount: row.affectedRequirementIds.length,
      daysUntilEffective: row.effectiveDate ? Math.ceil((row.effectiveDate.getTime() - today.getTime()) / DAY) : null,
      createdAt: row.createdAt.toISOString(),
    };
  }

  private async detail(row: Awaited<ReturnType<RegulatoryService['require']>>): Promise<RegulatoryUpdateDetail> {
    const organisationId = row.organisationId;
    const [requirements, reviewer, analysed] = await Promise.all([
      row.affectedRequirementIds.length ? this.impactRequirements(organisationId).then((all) => all.filter((requirement) => row.affectedRequirementIds.includes(requirement.id))) : Promise.resolve([]),
      row.reviewedById ? this.prisma.user.findFirst({ where: { id: row.reviewedById, organisationId }, select: { displayName: true } }) : Promise.resolve(null),
      this.prisma.activityEntry.findFirst({ where: { organisationId, entityType: REGULATORY_ENTITY, entityId: row.id, kind: 'SYSTEM', body: { startsWith: ANALYSED_PREFIX } }, orderBy: { createdAt: 'desc' }, select: { body: true } }),
    ]);
    const affectedRequirements: RegulatoryAffectedRequirement[] = requirements
      .map((requirement) => ({ requirement, ...scoreRequirement(row, requirement) }))
      .sort((left, right) => right.score - left.score)
      .map(({ requirement, score, matchedTerms }) => ({ id: requirement.id, reference: requirement.reference, title: requirement.title, categoryName: requirement.categoryName, assignmentCount: requirement.assignmentCount, score, matchedTerms }));
    return {
      ...this.toSummary(row),
      body: row.body,
      impactSummary: row.impactSummary,
      affectedRequirements,
      reviewedByName: reviewer?.displayName ?? null,
      reviewedAt: row.reviewedAt?.toISOString() ?? null,
      analysisProvider: analysed ? analysed.body.slice(ANALYSED_PREFIX.length, analysed.body.indexOf(')')) : null,
    };
  }
}
