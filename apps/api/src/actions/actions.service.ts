import { BadRequestException, ConflictException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '@growthplug-care/db';
import { startOfUtcDay } from '@growthplug-care/shared-utils';
import {
  ACTION_SOURCE_GROUPS,
  CORRECTIVE_ACTION_STATUSES,
  WORKABLE_ACTION_STATUSES,
  hasPermission,
  type CorrectiveActionDetail,
  type CorrectiveActionStatsSummary,
  type CorrectiveActionSummary,
  type Paginated,
  type RequestUser,
} from '@growthplug-care/shared-types';
import { AccessService } from '../access/access.service';
import { ActivityService } from '../activity/activity.service';
import { ComplianceTrailService } from '../activity/compliance-trail.service';
import { AuditService } from '../audit/audit.service';
import { Pagination } from '../common/dto/pagination.dto';
import { CreatorHelper } from '../common/helpers/creator.helper';
import { enumFilter, scopeToOrganisation, searchFilter } from '../common/helpers/organisation-scope.helper';
import { NotificationsService } from '../notifications/notifications.service';
import { ReferenceService } from '../reference/reference.service';
import { TasksService } from '../tasks/tasks.service';
import { ACTION_ENTITY, ACTION_REFERENCE_PREFIX, CHECKLIST_PROGRESS_CAP, REJECTED_ACTION_DUE_DAYS, REOPENED_ACTION_DUE_DAYS } from './constants/action.constants';
import {
  AssignActionDto,
  CancelActionDto,
  CloseActionDto,
  CreateActionDto,
  ListActionsDto,
  ProgressUpdateDto,
  RejectActionDto,
  ReopenActionDto,
  SubmitActionDto,
  UpdateActionDto,
  VerifyActionDto,
} from './dto/action.dto';
import { ACTION_INCLUDE, toActionSummary } from './helpers/action.mapper';
import { ActionSlaService } from './action-sla.service';
import { ActionSourcesService } from './action-sources.service';
import { ActionChecklistService } from './action-checklist.service';
import { diffChanges } from '../audit/helpers/change-diff.helper';

const WORKABLE = WORKABLE_ACTION_STATUSES as string[];
const addDays = (days: number) => {
  const date = startOfUtcDay();
  date.setUTCDate(date.getUTCDate() + days);
  return date;
};

/**
 * The life of a corrective action: raised, assigned, worked, submitted, verified by a
 * different person, then closed. Overdue is never stored; it follows from the due date.
 */
@Injectable()
export class ActionsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly access: AccessService,
    private readonly auditLog: AuditService,
    private readonly references: ReferenceService,
    private readonly tasks: TasksService,
    private readonly notifications: NotificationsService,
    private readonly activity: ActivityService,
    private readonly trail: ComplianceTrailService,
    private readonly sources: ActionSourcesService,
    private readonly sla: ActionSlaService,
    private readonly checklist: ActionChecklistService,
  ) {}

  // ── reading ───────────────────────────────────────────────────────────────
  async list(user: RequestUser, query: ListActionsDto): Promise<Paginated<CorrectiveActionSummary>> {
    const today = startOfUtcDay();
    const tomorrow = new Date(today.getTime() + 86_400_000);
    const where = {
      ...this.visibleTo(user),
      ...enumFilter(query.status, CORRECTIVE_ACTION_STATUSES, 'status'),
      ...(query.careHomeId ? { careHomeId: query.careHomeId } : {}),
      ...(query.ownerId ? { ownerId: query.ownerId } : {}),
      ...(query.priority ? { priority: query.priority as never } : {}),
      ...(query.sourceType ? { sourceType: query.sourceType as never } : query.sourceGroup ? { sourceType: { in: ACTION_SOURCE_GROUPS[query.sourceGroup as keyof typeof ACTION_SOURCE_GROUPS] as never[] } } : {}),
      ...(query.sourceId ? { sourceId: query.sourceId } : {}),
      ...(query.mine === 'true' ? { AND: [{ OR: [{ ownerId: user.id }, { managerId: user.id }] }] } : {}),
      ...(query.unassigned === 'true' ? { ownerId: null, status: { in: ['OPEN'] as never[] } } : {}),
      ...(query.open === 'true' ? { status: { in: [...WORKABLE, 'SUBMITTED'] as never[] } } : {}),
      ...(query.overdue === 'true' ? { status: { in: WORKABLE as never[] }, dueDate: { lt: today } } : {}),
      ...(query.dueToday === 'true' ? { status: { in: WORKABLE as never[] }, dueDate: { gte: today, lt: tomorrow } } : {}),
      ...searchFilter(query.search, ['title', 'reference', 'sourceReference']),
    };
    const [rows, total] = await Promise.all([
      this.prisma.correctiveAction.findMany({ where, include: ACTION_INCLUDE, orderBy: [{ dueDate: 'asc' }, { createdAt: 'desc' }], skip: query.skip, take: query.limit }),
      this.prisma.correctiveAction.count({ where }),
    ]);
    return Pagination.of(rows.map((row) => toActionSummary(row, today)), total, query) as unknown as Paginated<CorrectiveActionSummary>;
  }

  async get(user: RequestUser, id: string): Promise<CorrectiveActionDetail> {
    const today = startOfUtcDay();
    const row = await this.prisma.correctiveAction.findFirst({ where: { ...this.visibleTo(user), id }, include: ACTION_INCLUDE });
    if (!row) throw new NotFoundException('Action not found.');
    const verifier = row.verifiedById ? await this.prisma.user.findFirst({ where: { id: row.verifiedById }, select: { displayName: true } }) : null;
    const status = row.status as string;
    const canHere = (key: Parameters<typeof hasPermission>[1]) => hasPermission(user.access, key, row.careHomeId);
    const workable = WORKABLE.includes(status);
    await this.checklist.ensure(row.organisationId, row.id, row.actionPlan, row.verificationRequirements);
    return {
      ...toActionSummary(row, today),
      description: row.description,
      sourceTitle: row.sourceTitle,
      sourceLink: await this.sources.linkFor(row),
      actionPlan: row.actionPlan,
      rootCause: row.rootCause,
      verificationRequirements: row.verificationRequirements,
      riskId: row.riskId,
      risk: await this.linkedRisk(user, row.riskId),
      trainingStaff: await this.namedPeople(row.trainingStaffIds),
      checklist: await this.checklist.list(row.id),
      submittedAt: row.submittedAt?.toISOString() ?? null,
      verifiedAt: row.verifiedAt?.toISOString() ?? null,
      verifiedByName: verifier?.displayName ?? null,
      verificationComments: row.verificationComments,
      closureComments: row.closureComments,
      closedAt: row.closedAt?.toISOString() ?? null,
      permissions: {
        canEdit: (workable || status === 'SUBMITTED') && canHere('correctiveAction:edit'),
        canAssign: workable && canHere('correctiveAction:assign'),
        canWork: workable && !!row.ownerId && this.canWork(user, row),
        canVerify: status === 'SUBMITTED' && row.ownerId !== user.id && canHere('correctiveAction:verify'),
        canClose: status === 'VERIFIED' && canHere('correctiveAction:close'),
        canReopen: ['VERIFIED', 'CLOSED', 'CANCELLED'].includes(status) && canHere('correctiveAction:close'),
        canCancel: (workable || status === 'SUBMITTED') && canHere('correctiveAction:edit'),
      },
    };
  }

  /** Counts for the dashboard, limited to homes the user may see. */
  async stats(user: RequestUser, homeIds: string[]): Promise<CorrectiveActionStatsSummary> {
    const today = startOfUtcDay();
    const tomorrow = new Date(today.getTime() + 86_400_000);
    const base = { ...this.visibleTo(user), careHomeId: { in: homeIds } };
    const open = { status: { in: WORKABLE as never[] } };
    const [openCount, dueToday, overdue, awaitingVerification, completed, highPriority] = await Promise.all([
      this.prisma.correctiveAction.count({ where: { ...base, status: { in: [...WORKABLE, 'SUBMITTED'] as never[] } } }),
      this.prisma.correctiveAction.count({ where: { ...base, ...open, dueDate: { gte: today, lt: tomorrow } } }),
      this.prisma.correctiveAction.count({ where: { ...base, ...open, dueDate: { lt: today } } }),
      this.prisma.correctiveAction.count({ where: { ...base, status: 'SUBMITTED' } }),
      this.prisma.correctiveAction.count({ where: { ...base, status: { in: ['VERIFIED', 'CLOSED'] } } }),
      this.prisma.correctiveAction.count({ where: { ...base, status: { in: [...WORKABLE, 'SUBMITTED'] as never[] }, priority: { in: ['HIGH', 'CRITICAL'] } } }),
    ]);
    return { open: openCount, dueToday, overdue, awaitingVerification, completed, highPriority };
  }

  // ── raising and editing ───────────────────────────────────────────────────
  async create(user: RequestUser, dto: CreateActionDto): Promise<CorrectiveActionDetail> {
    const source = await this.sources.resolve(user, dto);
    this.access.assertHome(user, 'correctiveAction:create', source.careHomeId);
    const priority = (dto.priority ?? source.priority ?? 'MEDIUM') as never;
    const riskLevel = (dto.riskLevel ?? priority) as never;
    if (dto.riskId) await this.assertRiskFor(user.organisationId, dto.riskId, source.careHomeId);
    if (dto.trainingStaffIds?.length) await this.assertStaff(user.organisationId, dto.trainingStaffIds);
    const row = await this.insert(user, {
      careHomeId: source.careHomeId,
      title: dto.title.trim(),
      description: dto.description?.trim() || source.description,
      sourceType: source.sourceType,
      sourceId: source.sourceId,
      sourceReference: source.sourceReference,
      sourceTitle: source.sourceTitle,
      priority,
      riskLevel,
      ownerId: dto.ownerId,
      managerId: dto.managerId ?? source.managerId,
      // Left out, the date follows the organisation's service level for how serious the risk is.
      dueDate: dto.dueDate ? new Date(dto.dueDate) : await this.sla.dueDateFor(user.organisationId, riskLevel),
      actionPlan: dto.actionPlan?.trim(),
      rootCause: dto.rootCause?.trim(),
      verificationRequirements: dto.verificationRequirements?.trim(),
      riskId: dto.riskId,
      trainingStaffIds: dto.trainingStaffIds,
    });
    await this.checklist.sync(user.organisationId, row.id, 'PLAN', row.actionPlan);
    await this.checklist.sync(user.organisationId, row.id, 'VERIFICATION', row.verificationRequirements);
    return this.get(user, row.id);
  }

  async update(user: RequestUser, id: string, dto: UpdateActionDto): Promise<CorrectiveActionDetail> {
    const action = await this.requireRow(user, id);
    this.access.assertHome(user, 'correctiveAction:edit', action.careHomeId);
    if (!WORKABLE.includes(action.status) && action.status !== 'SUBMITTED') throw new ConflictException('This action is closed and cannot be changed.');
    if (dto.managerId) await this.assertPerson(user.organisationId, dto.managerId);
    if (dto.riskId) await this.assertRiskFor(user.organisationId, dto.riskId, action.careHomeId);
    if (dto.trainingStaffIds?.length) await this.assertStaff(user.organisationId, dto.trainingStaffIds);
    const data = {
      title: dto.title?.trim(),
      description: dto.description?.trim(),
      priority: dto.priority,
      riskLevel: dto.riskLevel,
      managerId: dto.managerId,
      dueDate: dto.dueDate ? new Date(dto.dueDate) : undefined,
      actionPlan: dto.actionPlan?.trim(),
      rootCause: dto.rootCause?.trim(),
      verificationRequirements: dto.verificationRequirements?.trim(),
      // An empty string unlinks the risk assessment.
      riskId: dto.riskId === undefined ? undefined : dto.riskId || null,
      trainingStaffIds: dto.trainingStaffIds,
    };
    const changes = diffChanges(action as unknown as Record<string, unknown>, data, {
      title: 'Title', description: 'Details', priority: 'Priority', riskLevel: 'Risk level', managerId: 'Responsible manager', dueDate: 'Due date', actionPlan: 'Action plan',
      rootCause: 'Root cause', verificationRequirements: 'How it will be verified', riskId: 'Risk assessment', trainingStaffIds: 'Staff needing training',
    });
    await this.prisma.correctiveAction.update({ where: { id }, data: { ...data, priority: data.priority as never, riskLevel: data.riskLevel as never, updatedBy: CreatorHelper.resolve(user) } });
    if (dto.actionPlan !== undefined) await this.checklist.sync(user.organisationId, id, 'PLAN', data.actionPlan ?? null);
    if (dto.verificationRequirements !== undefined) await this.checklist.sync(user.organisationId, id, 'VERIFICATION', data.verificationRequirements ?? null);
    if (dto.actionPlan !== undefined || dto.verificationRequirements !== undefined) await this.recomputeProgress(id);
    if (dto.dueDate) await this.prisma.task.updateMany({ where: this.openTaskWhere(id), data: { dueDate: new Date(dto.dueDate) } });
    await this.auditLog.record(user, { action: 'action.updated', entityType: ACTION_ENTITY, entityId: id, careHomeId: action.careHomeId, metadata: { changes, note: changes.length ? `Edited: ${changes.map((change) => change.field).join(', ')}` : undefined } });
    return this.get(user, id);
  }

  async assign(user: RequestUser, id: string, dto: AssignActionDto): Promise<CorrectiveActionDetail> {
    const action = await this.requireRow(user, id);
    this.access.assertHome(user, 'correctiveAction:assign', action.careHomeId);
    if (!WORKABLE.includes(action.status)) throw new ConflictException('This action can no longer be reassigned.');
    await this.assertOwnerCan(user.organisationId, dto.ownerId, action.careHomeId);
    if (dto.managerId) await this.assertPerson(user.organisationId, dto.managerId);
    const dueDate = dto.dueDate ? new Date(dto.dueDate) : action.dueDate;
    await this.prisma.correctiveAction.update({
      where: { id },
      data: {
        ownerId: dto.ownerId,
        managerId: dto.managerId ?? action.managerId,
        dueDate,
        status: action.status === 'OPEN' ? 'ASSIGNED' : undefined,
        updatedBy: CreatorHelper.resolve(user),
      },
    });
    await this.restartTask(action, dto.ownerId, dueDate);
    await this.notifications.notify(user.organisationId, [dto.ownerId], { type: 'action.assigned', title: 'A corrective action was assigned to you', body: action.title, link: this.link(id) });
    await this.activity.add(user, user.organisationId, ACTION_ENTITY, id, 'Assigned to a new owner', 'STATUS_CHANGE');
    await this.log(user, 'assigned', action);
    return this.get(user, id);
  }

  // ── doing the work ────────────────────────────────────────────────────────
  async recordProgress(user: RequestUser, id: string, dto: ProgressUpdateDto): Promise<CorrectiveActionDetail> {
    const action = await this.requireWorkable(user, id);
    const progress = dto.progress ?? action.progress;
    await this.prisma.correctiveAction.update({ where: { id }, data: { status: 'IN_PROGRESS', progress, updatedBy: CreatorHelper.resolve(user) } });
    await this.prisma.task.updateMany({ where: this.openTaskWhere(id), data: { status: 'IN_PROGRESS' } });
    await this.activity.add(user, user.organisationId, ACTION_ENTITY, id, `Progress ${progress}%: ${dto.note.trim()}`);
    return this.get(user, id);
  }

  async submit(user: RequestUser, id: string, dto: SubmitActionDto): Promise<CorrectiveActionDetail> {
    const action = await this.requireWorkable(user, id);
    // 100% has to mean the plan is done, so every step of it must be ticked first.
    const stepsLeft = await this.checklist.planStepsLeft(id);
    if (stepsLeft) throw new BadRequestException(`Tick off the ${stepsLeft === 1 ? 'last step' : `${stepsLeft} steps`} of the action plan before you submit it.`);
    await this.prisma.correctiveAction.update({ where: { id }, data: { status: 'SUBMITTED', progress: 100, submittedAt: new Date(), updatedBy: CreatorHelper.resolve(user) } });
    await this.tasks.completeForSource(ACTION_ENTITY, id, 'CORRECTIVE_ACTION');
    const verifiers = (await this.access.usersWithPermission(user.organisationId, 'correctiveAction:verify', action.careHomeId)).filter((verifier) => verifier !== action.ownerId);
    await this.notifications.notify(user.organisationId, [...verifiers, ...(action.managerId && action.managerId !== user.id ? [action.managerId] : [])], { type: 'action.verification.requested', title: 'A corrective action needs verifying', body: action.title, link: this.link(id) });
    await this.activity.add(user, user.organisationId, ACTION_ENTITY, id, `Submitted for verification: ${dto.notes.trim()}`, 'STATUS_CHANGE');
    await this.log(user, 'submitted', action);
    return this.get(user, id);
  }

  // ── checking the work ─────────────────────────────────────────────────────
  async verify(user: RequestUser, id: string, dto: VerifyActionDto): Promise<CorrectiveActionDetail> {
    const action = await this.requireVerifiable(user, id);
    const closeNow = !!dto.close && hasPermission(user.access, 'correctiveAction:close', action.careHomeId);
    if (dto.close && !closeNow) throw new ForbiddenException('You can verify this action but not close it.');
    const comments = dto.comments?.trim() || null;
    await this.prisma.correctiveAction.update({
      where: { id },
      data: {
        status: closeNow ? 'CLOSED' : 'VERIFIED',
        verifiedAt: new Date(),
        verifiedById: user.id,
        verificationComments: comments,
        ...(closeNow ? { closedAt: new Date(), closureComments: comments } : {}),
        updatedBy: CreatorHelper.resolve(user),
      },
    });
    await this.notifyDecision(user, action, closeNow ? 'Your corrective action was verified and closed' : 'Your corrective action was verified');
    await this.activity.add(user, user.organisationId, ACTION_ENTITY, id, closeNow ? 'Verified and closed' : 'Verified', 'STATUS_CHANGE');
    if (closeNow && action.sourceType === 'COMPLIANCE_REVIEW' && action.sourceId) await this.trail.forReview(user, action.sourceId, `Corrective action ${action.reference} verified and closed`);
    await this.log(user, closeNow ? 'verified-closed' : 'verified', action);
    return this.get(user, id);
  }

  async reject(user: RequestUser, id: string, dto: RejectActionDto): Promise<CorrectiveActionDetail> {
    const action = await this.requireVerifiable(user, id);
    const dueDate = action.dueDate > startOfUtcDay() ? action.dueDate : addDays(REJECTED_ACTION_DUE_DAYS);
    await this.prisma.correctiveAction.update({ where: { id }, data: { status: 'REJECTED', progress: 90, submittedAt: null, verificationComments: dto.comments.trim(), dueDate, updatedBy: CreatorHelper.resolve(user) } });
    await this.restartTask(action, action.ownerId, dueDate);
    await this.notifyDecision(user, action, 'Your corrective action needs more work');
    await this.activity.add(user, user.organisationId, ACTION_ENTITY, id, `Returned for correction: ${dto.comments.trim()}`, 'STATUS_CHANGE');
    await this.log(user, 'rejected', action);
    return this.get(user, id);
  }

  async close(user: RequestUser, id: string, dto: CloseActionDto): Promise<CorrectiveActionDetail> {
    const action = await this.requireRow(user, id);
    this.access.assertHome(user, 'correctiveAction:close', action.careHomeId);
    if (action.status !== 'VERIFIED') throw new ConflictException('Only a verified action can be closed.');
    await this.prisma.correctiveAction.update({ where: { id }, data: { status: 'CLOSED', closedAt: new Date(), closureComments: dto.comments?.trim() || null, updatedBy: CreatorHelper.resolve(user) } });
    await this.activity.add(user, user.organisationId, ACTION_ENTITY, id, 'Closed', 'STATUS_CHANGE');
    if (action.sourceType === 'COMPLIANCE_REVIEW' && action.sourceId) await this.trail.forReview(user, action.sourceId, `Corrective action ${action.reference} closed`);
    await this.log(user, 'closed', action);
    return this.get(user, id);
  }

  async reopen(user: RequestUser, id: string, dto: ReopenActionDto): Promise<CorrectiveActionDetail> {
    const action = await this.requireRow(user, id);
    this.access.assertHome(user, 'correctiveAction:close', action.careHomeId);
    if (!['VERIFIED', 'CLOSED', 'CANCELLED'].includes(action.status)) throw new ConflictException('Only a finished or cancelled action can be reopened.');
    const dueDate = dto.dueDate ? new Date(dto.dueDate) : action.dueDate > startOfUtcDay() ? action.dueDate : addDays(REOPENED_ACTION_DUE_DAYS);
    await this.prisma.correctiveAction.update({
      where: { id },
      data: { status: 'REOPENED', progress: Math.min(action.progress, 90), submittedAt: null, verifiedAt: null, verifiedById: null, verificationComments: null, closedAt: null, closureComments: null, dueDate, updatedBy: CreatorHelper.resolve(user) },
    });
    if (action.ownerId) {
      await this.restartTask(action, action.ownerId, dueDate);
      await this.notifications.notify(user.organisationId, [action.ownerId], { type: 'action.reopened', title: 'A corrective action was reopened', body: action.title, link: this.link(id) });
    }
    await this.activity.add(user, user.organisationId, ACTION_ENTITY, id, `Reopened: ${dto.reason.trim()}`, 'STATUS_CHANGE');
    await this.log(user, 'reopened', action);
    return this.get(user, id);
  }

  async cancel(user: RequestUser, id: string, dto: CancelActionDto): Promise<CorrectiveActionDetail> {
    const action = await this.requireRow(user, id);
    this.access.assertHome(user, 'correctiveAction:edit', action.careHomeId);
    if (!WORKABLE.includes(action.status) && action.status !== 'SUBMITTED') throw new ConflictException('This action is already finished.');
    await this.prisma.correctiveAction.update({ where: { id }, data: { status: 'CANCELLED', closureComments: dto.reason.trim(), updatedBy: CreatorHelper.resolve(user) } });
    await this.prisma.task.updateMany({ where: this.openTaskWhere(id), data: { status: 'CANCELLED' } });
    await this.activity.add(user, user.organisationId, ACTION_ENTITY, id, `Cancelled: ${dto.reason.trim()}`, 'STATUS_CHANGE');
    await this.log(user, 'cancelled', action);
    return this.get(user, id);
  }

  async comments(user: RequestUser, id: string) {
    await this.requireRow(user, id);
    return this.activity.list(user.organisationId, ACTION_ENTITY, id);
  }

  async addComment(user: RequestUser, id: string, body: string) {
    await this.requireRow(user, id);
    await this.activity.add(user, user.organisationId, ACTION_ENTITY, id, body);
    return this.activity.list(user.organisationId, ACTION_ENTITY, id);
  }

  // ── used by other modules ─────────────────────────────────────────────────
  /** Creates the action row, its notification to the people who assign work, and its history. */
  async insert(user: RequestUser, input: Parameters<ActionsService['writeRow']>[1]) {
    const row = await this.writeRow(user, input);
    if (row.ownerId) {
      await this.tasks.createRecord(row.organisationId, { type: 'CORRECTIVE_ACTION', title: `Action: ${row.title}`, description: row.reference, careHomeId: row.careHomeId, assigneeId: row.ownerId, dueDate: row.dueDate, sourceType: ACTION_ENTITY, sourceId: row.id });
      await this.notifications.notify(row.organisationId, [row.ownerId], { type: 'action.assigned', title: 'A corrective action was assigned to you', body: row.title, link: this.link(row.id) });
    } else {
      const assigners = await this.access.usersWithPermission(row.organisationId, 'correctiveAction:assign', row.careHomeId);
      await this.notifications.notify(row.organisationId, assigners.filter((id) => id !== user.id), { type: 'action.raised', title: 'A corrective action needs an owner', body: row.title, link: this.link(row.id) });
    }
    await this.activity.add(user, row.organisationId, ACTION_ENTITY, row.id, row.sourceReference ? `Raised from ${row.sourceReference}` : 'Raised', 'STATUS_CHANGE');
    if (row.sourceType === 'COMPLIANCE_REVIEW' && row.sourceId) await this.trail.forReview(user, row.sourceId, `Corrective action ${row.reference} raised`);
    await this.auditLog.record(user, { action: 'action.raised', entityType: ACTION_ENTITY, entityId: row.id, careHomeId: row.careHomeId });
    return row;
  }

  private async writeRow(
    user: RequestUser,
    input: {
      careHomeId: string; title: string; description?: string | null; sourceType: string; sourceId?: string | null; sourceReference?: string | null; sourceTitle?: string | null;
      priority: never; riskLevel?: never; ownerId?: string; managerId?: string | null; dueDate: Date; actionPlan?: string; rootCause?: string; verificationRequirements?: string; riskId?: string; trainingStaffIds?: string[];
    },
  ) {
    const organisationId = user.organisationId;
    if (input.ownerId) await this.assertOwnerCan(organisationId, input.ownerId, input.careHomeId);
    if (input.managerId) await this.assertPerson(organisationId, input.managerId);
    const reference = await this.references.next(organisationId, ACTION_REFERENCE_PREFIX);
    return this.prisma.correctiveAction.create({
      data: {
        organisationId,
        reference,
        careHomeId: input.careHomeId,
        title: input.title,
        description: input.description ?? undefined,
        sourceType: input.sourceType as never,
        sourceId: input.sourceId ?? undefined,
        sourceReference: input.sourceReference ?? undefined,
        sourceTitle: input.sourceTitle ?? undefined,
        priority: input.priority,
        riskLevel: input.riskLevel,
        ownerId: input.ownerId,
        managerId: input.managerId ?? undefined,
        dueDate: input.dueDate,
        actionPlan: input.actionPlan,
        rootCause: input.rootCause,
        verificationRequirements: input.verificationRequirements,
        riskId: input.riskId,
        trainingStaffIds: input.trainingStaffIds ?? [],
        status: input.ownerId ? 'ASSIGNED' : 'OPEN',
        createdBy: CreatorHelper.resolve(user),
      },
    });
  }

  // ── internals ─────────────────────────────────────────────────────────────
  /** Everyone sees actions they own or manage; `view` shows every action in a home. */
  private visibleTo(user: RequestUser) {
    const scope = this.access.scope(user, 'correctiveAction:view');
    return {
      ...scopeToOrganisation(user.organisationId),
      ...(scope.all ? {} : { OR: [{ careHomeId: { in: scope.homeIds } }, { ownerId: user.id }, { managerId: user.id }] }),
    };
  }

  private canWork(user: RequestUser, action: { ownerId: string | null; managerId: string | null; careHomeId: string }): boolean {
    if (!hasPermission(user.access, 'correctiveAction:submit', action.careHomeId)) return false;
    return action.ownerId === user.id || action.managerId === user.id || hasPermission(user.access, 'correctiveAction:edit', action.careHomeId);
  }

  private async requireRow(user: RequestUser, id: string) {
    const row = await this.prisma.correctiveAction.findFirst({ where: { ...this.visibleTo(user), id } });
    if (!row) throw new NotFoundException('Action not found.');
    return row;
  }

  private async requireWorkable(user: RequestUser, id: string) {
    const row = await this.requireRow(user, id);
    if (!WORKABLE.includes(row.status)) throw new ConflictException('This action is not being worked on right now.');
    if (!row.ownerId) throw new ConflictException('Assign an owner before work is recorded.');
    if (!this.canWork(user, row)) throw new ForbiddenException('Only the owner can record work on this action.');
    return row;
  }

  private async requireVerifiable(user: RequestUser, id: string) {
    const row = await this.requireRow(user, id);
    this.access.assertHome(user, 'correctiveAction:verify', row.careHomeId);
    if (row.status !== 'SUBMITTED') throw new ConflictException('This action is not waiting to be verified.');
    if (row.ownerId === user.id) throw new ForbiddenException('An action must be verified by someone other than its owner.');
    return row;
  }

  private openTaskWhere(actionId: string) {
    return { sourceType: ACTION_ENTITY, sourceId: actionId, type: 'CORRECTIVE_ACTION' as const, status: { in: ['OPEN', 'IN_PROGRESS'] as never[] } };
  }

  /** Replaces the owner's open task, so a reassigned or returned action shows up on the right list. */
  private async restartTask(action: { id: string; title: string; reference: string; careHomeId: string; organisationId: string }, ownerId: string | null, dueDate: Date) {
    await this.prisma.task.updateMany({ where: this.openTaskWhere(action.id), data: { status: 'CANCELLED' } });
    if (!ownerId) return;
    await this.tasks.createRecord(action.organisationId, { type: 'CORRECTIVE_ACTION', title: `Action: ${action.title}`, description: action.reference, careHomeId: action.careHomeId, assigneeId: ownerId, dueDate, sourceType: ACTION_ENTITY, sourceId: action.id });
  }

  private async notifyDecision(user: RequestUser, action: { id: string; title: string; ownerId: string | null; managerId: string | null; organisationId: string }, title: string) {
    const recipients = [action.ownerId, action.managerId].filter((id): id is string => !!id && id !== user.id);
    await this.notifications.notify(action.organisationId, recipients, { type: 'action.decision', title, body: action.title, link: this.link(action.id) });
  }

  /** Ticks or unticks one checklist line. Progress follows the share ticked, up to just short of done. */
  async tickChecklist(user: RequestUser, id: string, itemId: string, completed: boolean): Promise<CorrectiveActionDetail> {
    const action = await this.requireRow(user, id);
    const canHere = (key: Parameters<typeof hasPermission>[1]) => hasPermission(user.access, key, action.careHomeId);
    if (!canHere('correctiveAction:submit') && !canHere('correctiveAction:verify') && !canHere('correctiveAction:edit')) throw new ForbiddenException('You cannot tick off steps on this action.');
    if (!WORKABLE.includes(action.status) && action.status !== 'SUBMITTED') throw new ConflictException('This action is closed, so its steps can no longer be changed.');
    await this.checklist.tick(user, id, itemId, completed);
    await this.recomputeProgress(id);
    return this.get(user, id);
  }

  private async recomputeProgress(id: string) {
    const progress = await this.checklist.progress(id);
    if (progress === null) return;
    const row = await this.prisma.correctiveAction.findFirst({ where: { id }, select: { status: true } });
    if (!row || !(WORKABLE.includes(row.status) || row.status === 'SUBMITTED')) return;
    const capped = Math.min(progress, CHECKLIST_PROGRESS_CAP);
    await this.prisma.correctiveAction.update({ where: { id }, data: { progress: row.status === 'SUBMITTED' ? 100 : capped, ...(capped > 0 && ['ASSIGNED', 'REOPENED', 'REJECTED'].includes(row.status) ? { status: 'IN_PROGRESS' } : {}) } });
  }

  private async linkedRisk(user: RequestUser, riskId: string | null) {
    if (!riskId) return null;
    const risk = await this.prisma.risk.findFirst({ where: { ...scopeToOrganisation(user.organisationId), id: riskId, ...this.access.homeFilter(user, 'risk:view') }, select: { id: true, reference: true, title: true } });
    return risk ? { id: risk.id, reference: risk.reference, title: risk.title } : null;
  }

  private async namedPeople(ids: string[]) {
    if (!ids.length) return [];
    const people = await this.prisma.user.findMany({ where: { id: { in: ids } }, select: { id: true, displayName: true } });
    return people.map((person) => ({ id: person.id, displayName: person.displayName }));
  }

  private async assertRiskFor(organisationId: string, riskId: string, careHomeId: string) {
    if (!(await this.prisma.risk.count({ where: { id: riskId, organisationId, careHomeId } }))) throw new BadRequestException('That risk assessment does not belong to this care home.');
  }

  private async assertStaff(organisationId: string, ids: string[]) {
    const count = await this.prisma.user.count({ where: { id: { in: ids }, organisationId, accountStatus: { not: 'DEACTIVATED' } } });
    if (count !== new Set(ids).size) throw new BadRequestException('One of the people you chose to train does not belong to this organisation.');
  }

  private async assertOwnerCan(organisationId: string, ownerId: string, careHomeId: string) {
    await this.assertPerson(organisationId, ownerId);
    const eligible = await this.access.usersWithPermission(organisationId, 'correctiveAction:submit', careHomeId);
    if (!eligible.includes(ownerId)) throw new BadRequestException('That person is not able to carry out actions in this care home.');
  }

  private async assertPerson(organisationId: string, userId: string) {
    if (!(await this.prisma.user.count({ where: { id: userId, organisationId, accountStatus: { not: 'DEACTIVATED' } } }))) throw new BadRequestException('That person does not belong to this organisation.');
  }

  private link(id: string) {
    return `/actions/detail/?id=${id}`;
  }

  private log(user: RequestUser, verb: string, action: { id: string; careHomeId: string }) {
    return this.auditLog.record(user, { action: `action.${verb}`, entityType: ACTION_ENTITY, entityId: action.id, careHomeId: action.careHomeId });
  }
}
