import { BadRequestException, ConflictException, ForbiddenException, Injectable } from '@nestjs/common';
import { PrismaService } from '@growthplug-care/db';
import { hasPermission, type ChecklistItem, type RequestUser, type RiskLevel, type WorkOrderDetail, type WorkOrderStatus, type WorkOrderType } from '@growthplug-care/shared-types';
import { ActionsService } from '../actions/actions.service';
import { AccessService } from '../access/access.service';
import { ActivityService } from '../activity/activity.service';
import { AuditService } from '../audit/audit.service';
import { CreatorHelper } from '../common/helpers/creator.helper';
import { NotificationsService } from '../notifications/notifications.service';
import { TasksService } from '../tasks/tasks.service';
import { ASSET_ENTITY } from '../assets/constants/asset.constants';
import { SCHEDULE_ENTITY, WORK_ORDER_ENTITY } from './constants/maintenance.constants';
import {
  AssignWorkOrderDto,
  CompleteWorkOrderDto,
  ChecklistResultDto,
  FollowUpDto,
  ReasonDto,
  VerifyWorkOrderDto,
} from './dto/work-order.dto';
import { MaintenanceSchedulesService } from './maintenance-schedules.service';
import { MaintenanceService } from './maintenance.service';
import { advanceSchedule } from './helpers/schedule.helper';
import { canMove, inspectionPassed, transitionError } from './helpers/work-order-workflow.helper';
import { parseChecklist, SYSTEM_REPORTER_ID, type WorkOrderRow } from './helpers/work-order.mapper';

const link = (id: string) => `/maintenance/detail/?id=${id}`;
const OPEN_TASKS = ['OPEN', 'IN_PROGRESS'] as never[];

type Row = WorkOrderRow & Record<string, any>;

/** Moves a job through Reported → Assigned → In progress → Completed → Checked, with the rules about who may do each step. */
@Injectable()
export class WorkOrderWorkflowService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly access: AccessService,
    private readonly auditLog: AuditService,
    private readonly tasks: TasksService,
    private readonly notifications: NotificationsService,
    private readonly activity: ActivityService,
    private readonly actions: ActionsService,
    private readonly maintenance: MaintenanceService,
    private readonly schedules: MaintenanceSchedulesService,
  ) {}

  /** Assigns the job, or hands it to someone else while it is still waiting to start. */
  async assign(user: RequestUser, id: string, dto: AssignWorkOrderDto): Promise<WorkOrderDetail> {
    const row = await this.maintenance.requireRow(user, id);
    this.access.assertHome(user, 'maintenance:assign', row.careHomeId);
    this.assertMove(row, 'ASSIGNED', {});
    await this.maintenance.assertAssignee(user.organisationId, row.careHomeId, dto.assigneeId);
    const dueDate = dto.dueDate ? new Date(dto.dueDate) : row.dueDate;
    const updated = await this.save(user, row, { status: 'ASSIGNED', assigneeId: dto.assigneeId, dueDate }, 'assigned', `Assigned to ${(await this.maintenance.userNames([dto.assigneeId])).get(dto.assigneeId) ?? 'a team member'}`);
    await this.replaceTask(updated, dto.assigneeId);
    if (dto.assigneeId !== user.id) {
      await this.notifications.notify(user.organisationId, [dto.assigneeId], { type: 'maintenance.assigned', title: 'A maintenance job has been assigned to you', body: row.reference, link: link(id) });
    }
    return this.maintenance.detail(user, updated);
  }

  async start(user: RequestUser, id: string): Promise<WorkOrderDetail> {
    const row = await this.maintenance.requireRow(user, id);
    this.assertMayWork(user, row);
    this.assertMove(row, 'IN_PROGRESS', {});
    const resumed = row.status === 'AWAITING_PARTS';
    const updated = await this.save(user, row, { status: 'IN_PROGRESS', startedAt: row.startedAt ?? new Date() }, 'started', resumed ? 'Work resumed' : 'Work started');
    return this.maintenance.detail(user, updated);
  }

  async hold(user: RequestUser, id: string, dto: ReasonDto): Promise<WorkOrderDetail> {
    const row = await this.maintenance.requireRow(user, id);
    this.assertMayWork(user, row);
    this.assertMove(row, 'AWAITING_PARTS', { reason: dto.reason });
    const updated = await this.save(user, row, { status: 'AWAITING_PARTS' }, 'on_hold', `Waiting for parts or access: ${dto.reason.trim()}`);
    return this.maintenance.detail(user, updated);
  }

  async complete(user: RequestUser, id: string, dto: CompleteWorkOrderDto): Promise<WorkOrderDetail> {
    const row = await this.maintenance.requireRow(user, id);
    this.assertMayWork(user, row);
    const checklist = this.mergeResults(parseChecklist(row.checklistResults), dto.checklistResults);
    this.assertMove(row, 'COMPLETED', { resolutionNotes: dto.resolutionNotes, labourHours: dto.labourHours, cost: dto.cost, checklist });
    if (dto.returnAssetToService && row.assetId && !hasPermission(user.access, 'asset:edit', row.careHomeId)) {
      throw new ForbiddenException('You cannot change the status of assets in this care home.');
    }
    const now = new Date();
    const isInspection = row.type === 'INSPECTION';
    const updated = await this.save(
      user,
      row,
      {
        status: 'COMPLETED',
        completedAt: now,
        startedAt: row.startedAt ?? now,
        resolutionNotes: dto.resolutionNotes.trim(),
        labourHours: dto.labourHours,
        cost: dto.cost,
        checklistResults: checklist,
        inspectionPassed: isInspection ? inspectionPassed(checklist) : null,
        supplierId: dto.supplierId?.trim() || row.supplierId,
      },
      'completed',
      isInspection ? `Inspection completed: ${checklist.filter((item) => item.result === 'FAIL').length} item(s) failed` : 'Work completed',
    );
    await this.tasks.completeForSource(WORK_ORDER_ENTITY, id, 'MAINTENANCE');
    await this.afterCompletion(user, row, now, dto.returnAssetToService === true);
    const checkers = await this.access.usersWithPermission(user.organisationId, 'maintenance:verify', row.careHomeId);
    await this.notifications.notify(user.organisationId, checkers.filter((person) => person !== user.id && person !== row.assigneeId), { type: 'maintenance.completed', title: 'A maintenance job is ready to be checked', body: row.reference, link: link(id) });
    return this.maintenance.detail(user, updated);
  }

  /** Someone other than the person who did the work confirms it. */
  async verify(user: RequestUser, id: string, dto: VerifyWorkOrderDto): Promise<WorkOrderDetail> {
    const row = await this.maintenance.requireRow(user, id);
    this.access.assertHome(user, 'maintenance:verify', row.careHomeId);
    this.assertMove(row, 'VERIFIED', { actorId: user.id });
    const updated = await this.save(user, row, { status: 'VERIFIED', verifiedById: user.id, verifiedAt: new Date() }, 'verified', dto.comments?.trim() ? `Checked: ${dto.comments.trim()}` : 'Checked and signed off');
    if (row.type === 'REACTIVE' && row.reportedById !== user.id && row.reportedById !== SYSTEM_REPORTER_ID) {
      await this.notifications.notify(user.organisationId, [row.reportedById], { type: 'maintenance.resolved', title: 'A job you reported has been completed', body: row.reference, link: link(id) });
    }
    return this.maintenance.detail(user, updated);
  }

  /** The checker sends a completed job back when something still needs doing. */
  async reopen(user: RequestUser, id: string, dto: ReasonDto): Promise<WorkOrderDetail> {
    const row = await this.maintenance.requireRow(user, id);
    this.access.assertHome(user, 'maintenance:verify', row.careHomeId);
    this.assertMove(row, 'IN_PROGRESS', { reason: dto.reason });
    const updated = await this.save(user, row, { status: 'IN_PROGRESS', completedAt: null }, 'reopened', `Sent back: ${dto.reason.trim()}`);
    if (row.assigneeId) {
      await this.replaceTask(updated, row.assigneeId);
      await this.notifications.notify(user.organisationId, [row.assigneeId], { type: 'maintenance.reopened', title: 'A maintenance job has been sent back', body: row.reference, link: link(id) });
    }
    return this.maintenance.detail(user, updated);
  }

  async cancel(user: RequestUser, id: string, dto: ReasonDto): Promise<WorkOrderDetail> {
    const row = await this.maintenance.requireRow(user, id);
    this.access.assertHome(user, 'maintenance:edit', row.careHomeId);
    this.assertMove(row, 'CANCELLED', { reason: dto.reason });
    const updated = await this.save(user, row, { status: 'CANCELLED' }, 'cancelled', `Cancelled: ${dto.reason.trim()}`);
    await this.prisma.task.updateMany({ where: { sourceType: WORK_ORDER_ENTITY, sourceId: id, type: 'MAINTENANCE', status: { in: OPEN_TASKS } }, data: { status: 'CANCELLED' } });
    // A cancelled planned job counts as skipped, so the schedule moves on instead of raising it again tomorrow.
    if (row.type === 'PREVENTIVE' && row.scheduleId) await this.advanceScheduleFor(user, row.scheduleId, new Date(), `Planned job ${row.reference} was cancelled`);
    return this.maintenance.detail(user, updated);
  }

  /** A failed inspection item becomes a repair job or a corrective action, once. */
  async followUp(user: RequestUser, id: string, dto: FollowUpDto): Promise<WorkOrderDetail> {
    const row = await this.maintenance.requireRow(user, id);
    this.access.assertHome(user, 'maintenance:edit', row.careHomeId);
    if (row.type !== 'INSPECTION' || (row.status !== 'COMPLETED' && row.status !== 'VERIFIED')) throw new ConflictException('Follow-ups can be raised once an inspection is completed.');
    const checklist = parseChecklist(row.checklistResults);
    const item = checklist[dto.itemIndex];
    if (!item) throw new BadRequestException('That inspection item does not exist.');
    if (item.result !== 'FAIL') throw new ConflictException('Only items that failed can be followed up.');
    if (item.followUpReference) throw new ConflictException(`This item already has a follow-up (${item.followUpReference}).`);
    const title = (dto.title?.trim() || `Put right: ${item.text}`).slice(0, 160);
    const description = `Raised from inspection ${row.reference}.${item.note ? ` ${item.note}` : ''}`;
    const priority = (dto.priority ?? 'MEDIUM') as RiskLevel;
    let reference: string;
    if (dto.mode === 'WORK_ORDER') {
      this.access.assertHome(user, 'maintenance:create', row.careHomeId);
      const created = await this.maintenance.create(user, { careHomeId: row.careHomeId, type: 'REACTIVE', assetId: row.assetId ?? undefined, title, description, location: row.location ?? undefined, priority });
      reference = created.reference;
    } else {
      const action = await this.actions.create(user, { careHomeId: row.careHomeId, title, description, priority, sourceType: 'MANUAL' });
      reference = action.reference;
    }
    checklist[dto.itemIndex] = { ...item, followUpReference: reference };
    const updated = await this.prisma.workOrder.update({ where: { id }, data: { checklistResults: checklist as never, updatedBy: CreatorHelper.resolve(user) }, include: { careHome: { select: { name: true } }, asset: { select: { name: true, status: true } } } });
    await this.activity.add(user, user.organisationId, WORK_ORDER_ENTITY, id, `Follow-up ${reference} raised for “${item.text}”`, 'STATUS_CHANGE');
    await this.auditLog.record(user, { action: 'workorder.follow_up_raised', entityType: WORK_ORDER_ENTITY, entityId: id, careHomeId: row.careHomeId, metadata: { reference } });
    return this.maintenance.detail(user, updated);
  }

  // ── helpers ───────────────────────────────────────────────────────────────
  /** Only the person doing the job, or someone who assigns work, can move it along. */
  private assertMayWork(user: RequestUser, row: Row) {
    const mayEdit = hasPermission(user.access, 'maintenance:edit', row.careHomeId);
    const mayAssign = hasPermission(user.access, 'maintenance:assign', row.careHomeId);
    if (!(mayAssign || (mayEdit && row.assigneeId === user.id))) throw new ForbiddenException('Only the person assigned to this job, or someone who assigns work, can do this.');
  }

  /** Applies the pure rules; an illegal move is a conflict, missing information is a bad request. */
  private assertMove(row: Row, to: WorkOrderStatus, extra: { actorId?: string; reason?: string; resolutionNotes?: string; labourHours?: number; cost?: number; checklist?: ChecklistItem[] }) {
    const from = row.status as WorkOrderStatus;
    const problem = transitionError({ type: row.type as WorkOrderType, from, to, actorId: extra.actorId ?? '', assigneeId: row.assigneeId, ...extra });
    if (!problem) return;
    throw canMove(from, to) ? new BadRequestException(problem) : new ConflictException(problem);
  }

  /** Matches recorded results to the checklist lines by their text; lines the checklist did not have are added. */
  private mergeResults(existing: ChecklistItem[], results: ChecklistResultDto[] | undefined): ChecklistItem[] {
    const merged = existing.map((item) => ({ ...item }));
    for (const result of results ?? []) {
      const index = merged.findIndex((item) => item.text === result.text);
      const next: ChecklistItem = { text: result.text, result: result.result, ...(result.note?.trim() ? { note: result.note.trim() } : {}) };
      if (index >= 0) merged[index] = { ...merged[index], ...next };
      else merged.push(next);
    }
    return merged;
  }

  /** One update: the new fields, a history line and an audit record. */
  private async save(user: RequestUser, row: Row, data: Record<string, unknown>, auditAction: string, note: string): Promise<Row> {
    const updated = await this.prisma.workOrder.update({
      where: { id: row.id },
      data: { ...data, updatedBy: CreatorHelper.resolve(user) } as never,
      include: { careHome: { select: { name: true } }, asset: { select: { name: true, status: true } } },
    });
    await this.activity.add(user, user.organisationId, WORK_ORDER_ENTITY, row.id, note, 'STATUS_CHANGE');
    await this.auditLog.record(user, { action: `workorder.${auditAction}`, entityType: WORK_ORDER_ENTITY, entityId: row.id, careHomeId: row.careHomeId });
    return updated;
  }

  /** The person doing the job gets exactly one open task for it. */
  private async replaceTask(row: Row, assigneeId: string) {
    await this.prisma.task.updateMany({ where: { sourceType: WORK_ORDER_ENTITY, sourceId: row.id, type: 'MAINTENANCE', status: { in: OPEN_TASKS } }, data: { status: 'CANCELLED' } });
    await this.tasks.createRecord(row.organisationId, { type: 'MAINTENANCE', title: `Job: ${row.title}`.slice(0, 200), description: row.reference, careHomeId: row.careHomeId, assigneeId, dueDate: row.dueDate, sourceType: WORK_ORDER_ENTITY, sourceId: row.id });
  }

  /** Completed work moves the asset's service dates on and the planned schedule to its next date. */
  private async afterCompletion(user: RequestUser, row: Row, completedAt: Date, returnToService: boolean) {
    if (row.scheduleId) await this.advanceScheduleFor(user, row.scheduleId, completedAt, `Planned job ${row.reference} completed`);
    if (!row.assetId) return;
    await this.prisma.asset.updateMany({ where: { id: row.assetId, organisationId: user.organisationId }, data: { lastServiceAt: completedAt } });
    await this.schedules.syncAssetNextService(user.organisationId, row.assetId);
    if (returnToService && row.asset?.status === 'IN_REPAIR') {
      await this.prisma.asset.updateMany({ where: { id: row.assetId, organisationId: user.organisationId, status: 'IN_REPAIR' }, data: { status: 'ACTIVE' } });
      await this.activity.add(user, user.organisationId, ASSET_ENTITY, row.assetId, `Back in use after job ${row.reference}`, 'STATUS_CHANGE');
    }
  }

  private async advanceScheduleFor(user: RequestUser, scheduleId: string, from: Date, reason: string) {
    const schedule = await this.prisma.maintenanceSchedule.findFirst({ where: { id: scheduleId, organisationId: user.organisationId } });
    if (!schedule || !schedule.isActive) return;
    const nextDueAt = advanceSchedule(from, schedule.frequencyDays);
    await this.prisma.maintenanceSchedule.update({ where: { id: scheduleId }, data: { nextDueAt } });
    await this.schedules.syncAssetNextService(user.organisationId, schedule.assetId);
    await this.auditLog.record(user, { action: 'maintenance.schedule_advanced', entityType: SCHEDULE_ENTITY, entityId: scheduleId, careHomeId: schedule.careHomeId, metadata: { reason, nextDueAt: nextDueAt.toISOString() } });
  }
}
