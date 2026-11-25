import { BadRequestException, ConflictException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '@growthplug-care/db';
import {
  IMPROVEMENT_PLAN_INPUT_LABELS,
  IMPROVEMENT_PLAN_STATUSES,
  type ImprovementPlanContent,
  type ImprovementPlanDetail,
  type ImprovementPlanInput,
  type ImprovementPlanSummary,
  type Paginated,
  type RequestUser,
} from '@growthplug-care/shared-types';
import { AccessService } from '../access/access.service';
import { ActionsService } from '../actions/actions.service';
import { AuditService } from '../audit/audit.service';
import { Pagination } from '../common/dto/pagination.dto';
import { CreatorHelper } from '../common/helpers/creator.helper';
import { enumFilter, scopeToOrganisation, searchFilter } from '../common/helpers/organisation-scope.helper';
import { ReferenceService } from '../reference/reference.service';
import { IntelligenceAiService } from './ai/intelligence-ai.service';
import { PLAN_ENTITY, PLAN_REFERENCE_PREFIX } from './constants/intelligence.constants';
import type { CreatePlanActionsDto, GeneratePlanDto, ListPlansDto, UpdatePlanDto } from './dto/intelligence.dto';
import { buildTemplatePlan, planProgress, stepToAction, validatePlanContent } from './helpers/improvement-plan.helper';
import { PLAN_SYSTEM_PROMPT, planUserMessage } from './helpers/prompt.helper';
import { PlanInputsService } from './plan-inputs.service';

const PROVIDER_KEY = '_provider';
const EDITABLE = ['DRAFT', 'APPROVED', 'IN_PROGRESS'];
const FINAL = ['COMPLETED', 'CANCELLED'];

type PlanRow = NonNullable<Awaited<ReturnType<ImprovementPlansService['loadRow']>>>;

/**
 * Drafts, reviews and tracks improvement plans. The draft is a suggestion a person edits and approves;
 * actions are created only when someone presses the button for a step.
 */
@Injectable()
export class ImprovementPlansService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly access: AccessService,
    private readonly audit: AuditService,
    private readonly references: ReferenceService,
    private readonly ai: IntelligenceAiService,
    private readonly inputs: PlanInputsService,
    private readonly actions: ActionsService,
  ) {}

  async list(user: RequestUser, query: ListPlansDto): Promise<Paginated<ImprovementPlanSummary>> {
    const where = {
      ...scopeToOrganisation(user.organisationId),
      ...this.visibleTo(user),
      ...enumFilter(query.status, IMPROVEMENT_PLAN_STATUSES, 'status'),
      ...(query.careHomeId ? { careHomeId: query.careHomeId } : {}),
      ...searchFilter(query.search, ['title', 'reference']),
    };
    const [rows, total] = await Promise.all([
      this.prisma.improvementPlan.findMany({ where, include: { careHome: { select: { name: true } } }, orderBy: { createdAt: 'desc' }, skip: query.skip, take: query.limit }),
      this.prisma.improvementPlan.count({ where }),
    ]);
    const summaries = await Promise.all(rows.map(async (row) => this.toSummary(row, await this.statusesFor(user.organisationId as string, this.readContent(row.content)))));
    return Pagination.of(summaries, total, query) as unknown as Paginated<ImprovementPlanSummary>;
  }

  async get(user: RequestUser, id: string): Promise<ImprovementPlanDetail> {
    return this.detail(user, await this.require(user, id));
  }

  /** Builds a draft from the chosen inputs. Needs the right to create insights where the plan applies. */
  async generate(user: RequestUser, dto: GeneratePlanDto): Promise<ImprovementPlanDetail> {
    this.assertCan(user, 'insight:create', dto.careHomeId ?? null);
    const home = dto.careHomeId ? await this.prisma.careHome.findFirst({ where: scopeToOrganisation(user.organisationId, { id: dto.careHomeId }), select: { id: true, name: true } }) : null;
    if (dto.careHomeId && !home) throw new BadRequestException('That care home does not exist.');
    const scopeLabel = home?.name ?? 'the group';
    const requested = dto.inputs as ImprovementPlanInput[];

    const gathered = await this.inputs.gather(user, requested, home?.id, scopeLabel);
    const today = new Date();
    let content: ImprovementPlanContent | null = null;
    let provider = 'template';
    if (this.ai.enabled) {
      const generated = await this.ai.completeJson({
        system: PLAN_SYSTEM_PROMPT,
        user: planUserMessage(gathered.inputs, today.toISOString().slice(0, 10)),
        validate: (raw) => validatePlanContent(raw).content,
      });
      if (generated) { content = generated.value; provider = generated.label; }
    }
    content ??= buildTemplatePlan(gathered.inputs, today);

    const reference = await this.references.next(user.organisationId as string, PLAN_REFERENCE_PREFIX);
    const row = await this.prisma.improvementPlan.create({
      data: {
        organisationId: user.organisationId as string,
        careHomeId: home?.id ?? null,
        reference,
        title: (dto.title?.trim() || `Improvement plan: ${scopeLabel}`).slice(0, 160),
        scope: requested.map((input) => IMPROVEMENT_PLAN_INPUT_LABELS[input]).join('; '),
        status: 'DRAFT',
        isGenerated: true,
        content: { ...content, [PROVIDER_KEY]: provider } as never,
        sourceInsightIds: gathered.insightIds,
        ownerId: user.id,
        createdBy: CreatorHelper.resolve(user),
      },
    });
    await this.audit.record(user, { action: 'intelligence.plan.generated', entityType: PLAN_ENTITY, entityId: row.id, careHomeId: row.careHomeId, metadata: { provider, inputs: requested, skipped: gathered.skipped } });
    return this.detail(user, (await this.loadRow(row.id)) as PlanRow);
  }

  async update(user: RequestUser, id: string, dto: UpdatePlanDto): Promise<ImprovementPlanDetail> {
    const row = await this.require(user, id);
    this.assertCan(user, 'insight:edit', row.careHomeId);
    if (!EDITABLE.includes(row.status)) throw new ConflictException('A finished plan cannot be changed.');
    const data: Record<string, unknown> = { title: dto.title?.trim(), scope: dto.scope?.trim(), targetDate: dto.targetDate ? new Date(dto.targetDate) : undefined, updatedBy: CreatorHelper.resolve(user) };
    if (dto.content) {
      const checked = validatePlanContent(dto.content);
      if (!checked.ok || !checked.content) throw new BadRequestException(checked.errors[0] ?? 'The plan is not valid.');
      // Linked actions are kept from the stored plan by step title; anything the client sends for them is ignored.
      const previous = this.readContent(row.content);
      const steps = checked.content.steps.map((step) => {
        const { actions: _ignored, ...rest } = step;
        const earlier = previous.steps.find((candidate) => candidate.title === step.title)?.actions;
        return earlier?.length ? { ...rest, actions: earlier } : rest;
      });
      data['content'] = { ...checked.content, steps, [PROVIDER_KEY]: this.providerOf(row.content) };
    }
    await this.prisma.improvementPlan.update({ where: { id }, data: data as never });
    await this.audit.record(user, { action: 'intelligence.plan.updated', entityType: PLAN_ENTITY, entityId: id, careHomeId: row.careHomeId });
    return this.detail(user, (await this.loadRow(id)) as PlanRow);
  }

  /** A different person from the one who generated the plan approves it. */
  async approve(user: RequestUser, id: string): Promise<ImprovementPlanDetail> {
    const row = await this.require(user, id);
    this.assertCan(user, 'insight:edit', row.careHomeId);
    if (row.status !== 'DRAFT') throw new ConflictException('Only a draft plan can be approved.');
    if ((row.createdBy as { id?: string } | null)?.id === user.id) throw new ForbiddenException('Someone else needs to approve a plan you created.');
    return this.move(user, row, 'APPROVED', { approvedById: user.id, approvedAt: new Date() });
  }

  async start(user: RequestUser, id: string): Promise<ImprovementPlanDetail> {
    const row = await this.require(user, id);
    this.assertCan(user, 'insight:edit', row.careHomeId);
    if (row.status !== 'APPROVED') throw new ConflictException('Approve the plan before starting it.');
    return this.move(user, row, 'IN_PROGRESS');
  }

  async complete(user: RequestUser, id: string): Promise<ImprovementPlanDetail> {
    const row = await this.require(user, id);
    this.assertCan(user, 'insight:edit', row.careHomeId);
    if (row.status !== 'IN_PROGRESS') throw new ConflictException('Only a plan in progress can be completed.');
    return this.move(user, row, 'COMPLETED');
  }

  async cancel(user: RequestUser, id: string): Promise<ImprovementPlanDetail> {
    const row = await this.require(user, id);
    this.assertCan(user, 'insight:edit', row.careHomeId);
    if (FINAL.includes(row.status)) throw new ConflictException('This plan is already finished.');
    return this.move(user, row, 'CANCELLED');
  }

  /** One corrective action for each chosen step that does not have one yet. Needs an approved plan. */
  async createActions(user: RequestUser, id: string, dto: CreatePlanActionsDto): Promise<ImprovementPlanDetail> {
    const row = await this.require(user, id);
    this.assertCan(user, 'insight:edit', row.careHomeId);
    if (!['APPROVED', 'IN_PROGRESS'].includes(row.status)) throw new ConflictException('Approve the plan before creating actions from it.');
    const careHomeId = row.careHomeId ?? dto.careHomeId;
    if (!careHomeId) throw new BadRequestException('Choose the care home the actions are for.');
    this.assertCan(user, 'correctiveAction:create', careHomeId);

    const content = this.readContent(row.content);
    const today = new Date();
    let created = 0;
    for (const index of [...new Set(dto.stepIndexes)]) {
      const step = content.steps[index];
      if (!step || step.actions?.length) continue;
      const action = stepToAction(step, { reference: row.reference, title: row.title, objective: content.objective }, today);
      const detail = await this.actions.create(user, { careHomeId, title: action.title, description: action.description, dueDate: action.dueDate, priority: 'MEDIUM', ownerId: dto.ownerId });
      step.actions = [{ id: detail.id, reference: detail.reference, status: detail.status }];
      created++;
    }
    if (!created) throw new BadRequestException('Those steps already have actions, or the steps do not exist.');
    await this.prisma.improvementPlan.update({
      where: { id },
      data: { content: { ...content, [PROVIDER_KEY]: this.providerOf(row.content) } as never, status: row.status === 'APPROVED' ? 'IN_PROGRESS' : undefined, updatedBy: CreatorHelper.resolve(user) },
    });
    await this.audit.record(user, { action: 'intelligence.plan.actions', entityType: PLAN_ENTITY, entityId: id, careHomeId, metadata: { created } });
    return this.detail(user, (await this.loadRow(id)) as PlanRow);
  }

  async inProgressCount(user: RequestUser): Promise<number> {
    return this.prisma.improvementPlan.count({ where: { ...scopeToOrganisation(user.organisationId), ...this.visibleTo(user), status: 'IN_PROGRESS' } });
  }

  // ── helpers ───────────────────────────────────────────────────────────────
  private loadRow(id: string) {
    return this.prisma.improvementPlan.findFirst({ where: { id }, include: { careHome: { select: { name: true } } } });
  }

  private async require(user: RequestUser, id: string): Promise<PlanRow> {
    const row = await this.prisma.improvementPlan.findFirst({ where: { ...scopeToOrganisation(user.organisationId, { id }), ...this.visibleTo(user) }, include: { careHome: { select: { name: true } } } });
    if (!row) throw new NotFoundException('Improvement plan not found.');
    return row;
  }

  /** Group plans need organisation-wide access; a home's plan needs access to that home. */
  private visibleTo(user: RequestUser) {
    const scope = this.access.scope(user, 'insight:view');
    if (scope.all) return {};
    return { careHomeId: { in: scope.homeIds } };
  }

  private assertCan(user: RequestUser, key: Parameters<AccessService['assertHome']>[1], careHomeId: string | null) {
    this.access.assertHome(user, key, careHomeId);
  }

  private async move(user: RequestUser, row: PlanRow, status: 'APPROVED' | 'IN_PROGRESS' | 'COMPLETED' | 'CANCELLED', extra: Record<string, unknown> = {}): Promise<ImprovementPlanDetail> {
    await this.prisma.improvementPlan.update({ where: { id: row.id }, data: { status, ...extra, updatedBy: CreatorHelper.resolve(user) } as never });
    await this.audit.record(user, { action: `intelligence.plan.${status.toLowerCase()}`, entityType: PLAN_ENTITY, entityId: row.id, careHomeId: row.careHomeId });
    return this.detail(user, (await this.loadRow(row.id)) as PlanRow);
  }

  private readContent(raw: unknown): ImprovementPlanContent {
    const checked = validatePlanContent(raw);
    return checked.content ?? { objective: '', rootCauses: [], goals: [], steps: [], risks: [], successMeasures: [] };
  }

  private providerOf(raw: unknown): string | null {
    const value = (raw as Record<string, unknown> | null)?.[PROVIDER_KEY];
    return typeof value === 'string' ? value : null;
  }

  private async statusesFor(organisationId: string, content: ImprovementPlanContent): Promise<Map<string, string>> {
    const ids = content.steps.flatMap((step) => (step.actions ?? []).map((action) => action.id));
    if (!ids.length) return new Map();
    const rows = await this.prisma.correctiveAction.findMany({ where: { organisationId, id: { in: ids } }, select: { id: true, status: true } });
    return new Map(rows.map((row) => [row.id, row.status]));
  }

  private toSummary(row: PlanRow, statuses: Map<string, string>): ImprovementPlanSummary {
    const content = this.readContent(row.content);
    return {
      id: row.id,
      reference: row.reference,
      title: row.title,
      scope: row.scope,
      careHomeId: row.careHomeId,
      careHomeName: row.careHome?.name ?? null,
      status: row.status,
      isGenerated: row.isGenerated,
      provider: this.providerOf(row.content),
      stepCount: content.steps.length,
      ...planProgress(content.steps, statuses),
      targetDate: row.targetDate?.toISOString() ?? null,
      createdAt: row.createdAt.toISOString(),
    };
  }

  private async detail(user: RequestUser, row: PlanRow): Promise<ImprovementPlanDetail> {
    const content = this.readContent(row.content);
    const statuses = await this.statusesFor(row.organisationId, content);
    for (const step of content.steps) for (const action of step.actions ?? []) action.status = statuses.get(action.id) ?? action.status;
    const people = await this.prisma.user.findMany({ where: { organisationId: row.organisationId, id: { in: [row.approvedById, (row.createdBy as { id?: string } | null)?.id].filter((id): id is string => !!id) } }, select: { id: true, displayName: true } });
    const nameOf = (id: string | null | undefined) => people.find((person) => person.id === id)?.displayName ?? null;
    const creatorId = (row.createdBy as { id?: string } | null)?.id;
    const canEdit = this.can(user, 'insight:edit', row.careHomeId) && EDITABLE.includes(row.status);
    return {
      ...this.toSummary(row, statuses),
      content,
      sourceInsightIds: row.sourceInsightIds,
      ownerId: row.ownerId,
      createdByName: nameOf(creatorId),
      approvedByName: nameOf(row.approvedById),
      approvedAt: row.approvedAt?.toISOString() ?? null,
      permissions: {
        canEdit,
        canApprove: this.can(user, 'insight:edit', row.careHomeId) && row.status === 'DRAFT' && creatorId !== user.id,
        canCreateActions: ['APPROVED', 'IN_PROGRESS'].includes(row.status) && canEdit && (row.careHomeId ? this.can(user, 'correctiveAction:create', row.careHomeId) : user.access.organisation.includes('correctiveAction:create') || Object.values(user.access.homes).some((keys) => keys.includes('correctiveAction:create'))),
      },
    };
  }

  private can(user: RequestUser, key: Parameters<AccessService['assertHome']>[1], careHomeId: string | null): boolean {
    try {
      this.access.assertHome(user, key, careHomeId);
      return true;
    } catch {
      return false;
    }
  }
}
