import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '@growthplug-care/db';
import { startOfUtcDay } from '@growthplug-care/shared-utils';
import {
  OPEN_WORK_ORDER_STATUSES,
  WORK_ORDER_STATUSES,
  hasPermission,
  type LinkedActionView,
  type MaintenanceStats,
  type Paginated,
  type RequestUser,
  type RiskLevel,
  type WorkOrderCreated,
  type WorkOrderDetail,
  type WorkOrderReportView,
  type WorkOrderStatus,
  type WorkOrderSummary,
  type WorkOrderType,
} from '@growthplug-care/shared-types';
import { AccessService } from '../access/access.service';
import { ActivityService } from '../activity/activity.service';
import { AuditService } from '../audit/audit.service';
import { Pagination } from '../common/dto/pagination.dto';
import { CreatorHelper } from '../common/helpers/creator.helper';
import { enumFilter, scopeToOrganisation, searchFilter } from '../common/helpers/organisation-scope.helper';
import { NotificationsService } from '../notifications/notifications.service';
import { ReferenceService } from '../reference/reference.service';
import {
  MY_REPORTS_LIMIT,
  PREVENTIVE_DUE_SOON_DAYS,
  URGENT_PRIORITIES,
  WORK_ORDER_ENTITY,
  WORK_ORDER_REFERENCE_PREFIX,
} from './constants/maintenance.constants';
import { CreateWorkOrderDto, ListWorkOrdersDto, UpdateWorkOrderDto } from './dto/work-order.dto';
import { reactiveDueDate } from './helpers/work-order-due.helper';
import { NEXT_STATUSES } from './helpers/work-order-workflow.helper';
import {
  SYSTEM_REPORTER_ID,
  WORK_ORDER_INCLUDE,
  parseChecklist,
  toChecklistLines,
  toWorkOrderSummary,
  type WorkOrderRow,
} from './helpers/work-order.mapper';

const OPEN = [...OPEN_WORK_ORDER_STATUSES] as never[];
const DAY = 86_400_000;
const link = (id: string) => `/maintenance/detail/?id=${id}`;

/** Reporting, finding and changing work orders. The step-by-step workflow lives in WorkOrderWorkflowService. */
@Injectable()
export class MaintenanceService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly access: AccessService,
    private readonly auditLog: AuditService,
    private readonly references: ReferenceService,
    private readonly notifications: NotificationsService,
    private readonly activity: ActivityService,
  ) {}

  // ── reading ───────────────────────────────────────────────────────────────
  async list(user: RequestUser, query: ListWorkOrdersDto): Promise<Paginated<WorkOrderSummary>> {
    const today = startOfUtcDay();
    const where = {
      ...this.visibleTo(user),
      ...enumFilter(query.status, WORK_ORDER_STATUSES, 'status'),
      ...(query.careHomeId ? { careHomeId: query.careHomeId } : {}),
      ...(query.type ? { type: query.type as never } : {}),
      ...(query.priority ? { priority: query.priority as never } : {}),
      ...(query.assigneeId ? { assigneeId: query.assigneeId } : {}),
      ...(query.assetId ? { assetId: query.assetId } : {}),
      ...(query.scheduleId ? { scheduleId: query.scheduleId } : {}),
      ...(query.mine === 'true' ? { assigneeId: user.id } : {}),
      ...(query.unassigned === 'true' ? { assigneeId: null, status: { in: ['REPORTED'] as never[] } } : {}),
      ...(query.open === 'true' ? { status: { in: OPEN } } : {}),
      ...(query.overdue === 'true' ? { status: { in: OPEN }, dueDate: { lt: today } } : {}),
      ...(query.urgent === 'true' ? { status: { in: OPEN }, priority: { in: URGENT_PRIORITIES as never[] } } : {}),
      ...(query.awaitingVerification === 'true' ? { status: 'COMPLETED' as const } : {}),
      ...searchFilter(query.search, ['reference', 'title', 'location']),
    };
    const [rows, total] = await Promise.all([
      this.prisma.workOrder.findMany({ where, include: WORK_ORDER_INCLUDE, orderBy: [{ dueDate: 'asc' }, { createdAt: 'desc' }], skip: query.skip, take: query.limit }),
      this.prisma.workOrder.count({ where }),
    ]);
    const names = await this.userNames(rows.flatMap((row) => [row.assigneeId, row.reportedById]));
    return Pagination.of(rows.map((row) => toWorkOrderSummary(row, names, today)), total, query) as unknown as Paginated<WorkOrderSummary>;
  }

  async get(user: RequestUser, id: string): Promise<WorkOrderDetail> {
    return this.detail(user, await this.requireRow(user, id));
  }

  /** The fault reports a person made themselves, so frontline staff can follow them without being able to read every job. */
  async myReports(user: RequestUser): Promise<WorkOrderReportView[]> {
    const rows = await this.prisma.workOrder.findMany({
      where: scopeToOrganisation(user.organisationId, { reportedById: user.id }),
      include: { careHome: { select: { name: true } } },
      orderBy: { createdAt: 'desc' },
      take: MY_REPORTS_LIMIT,
    });
    return rows.map((row) => ({
      id: row.id,
      reference: row.reference,
      title: row.title,
      location: row.location,
      priority: row.priority as RiskLevel,
      status: row.status as WorkOrderStatus,
      careHomeName: row.careHome.name,
      createdAt: row.createdAt.toISOString(),
    }));
  }

  /** Counts for the dashboard, limited to homes the user may see. */
  async stats(user: RequestUser, homeIds: string[]): Promise<MaintenanceStats> {
    const today = startOfUtcDay();
    const base = { AND: [this.visibleTo(user), { careHomeId: { in: homeIds } }] };
    const soon = new Date(today.getTime() + PREVENTIVE_DUE_SOON_DAYS * DAY);
    const [open, overdue, highPriorityOpen, awaitingVerification, preventiveDueSoon] = await Promise.all([
      this.prisma.workOrder.count({ where: { ...base, status: { in: OPEN } } }),
      this.prisma.workOrder.count({ where: { ...base, status: { in: OPEN }, dueDate: { lt: today } } }),
      this.prisma.workOrder.count({ where: { ...base, status: { in: OPEN }, priority: { in: URGENT_PRIORITIES as never[] } } }),
      this.prisma.workOrder.count({ where: { ...base, status: 'COMPLETED' } }),
      this.prisma.maintenanceSchedule.count({ where: { AND: [{ ...scopeToOrganisation(user.organisationId), ...this.access.homeFilter(user, 'maintenance:view') }, { careHomeId: { in: homeIds } }], isActive: true, nextDueAt: { lte: soon } } }),
    ]);
    return { open, overdue, highPriorityOpen, awaitingVerification, preventiveDueSoon };
  }

  // ── reporting and editing ─────────────────────────────────────────────────
  /** Anyone who may report faults in the home can; they need view access to read the job back. */
  async create(user: RequestUser, dto: CreateWorkOrderDto): Promise<WorkOrderCreated> {
    const type = (dto.type ?? 'REACTIVE') as WorkOrderType;
    this.access.assertHome(user, 'maintenance:create', dto.careHomeId);
    if (type !== 'REACTIVE') this.access.assertHome(user, 'maintenance:edit', dto.careHomeId);
    const home = await this.prisma.careHome.findFirst({ where: scopeToOrganisation(user.organisationId, { id: dto.careHomeId }), select: { id: true, homeManagerId: true } });
    if (!home) throw new BadRequestException('That care home does not exist.');
    if (dto.assetId) await this.assertAsset(user.organisationId, dto.assetId, home.id);
    const priority = (dto.priority ?? 'MEDIUM') as RiskLevel;
    const now = new Date();
    const dueDate = dto.dueDate ? new Date(dto.dueDate) : reactiveDueDate(priority, now);
    const reference = await this.references.next(user.organisationId, WORK_ORDER_REFERENCE_PREFIX);
    const row = await this.prisma.workOrder.create({
      data: {
        organisationId: user.organisationId,
        careHomeId: home.id,
        reference,
        type: type as never,
        assetId: dto.assetId ?? null,
        title: dto.title.trim(),
        description: dto.description?.trim() || null,
        location: dto.location?.trim() || null,
        priority: priority as never,
        status: 'REPORTED',
        reportedById: user.id,
        dueDate,
        checklistResults: toChecklistLines(dto.checklist) as never,
        createdBy: CreatorHelper.resolve(user),
      },
    });
    const urgent = URGENT_PRIORITIES.includes(priority);
    const leads = await this.access.usersWithPermission(user.organisationId, 'maintenance:assign', home.id);
    await this.notifications.notify(user.organisationId, [...leads, ...(urgent && home.homeManagerId ? [home.homeManagerId] : [])].filter((id) => id !== user.id), {
      type: urgent ? 'maintenance.urgent' : 'maintenance.reported',
      title: urgent ? 'A maintenance fault needs urgent attention' : 'A maintenance job has been reported',
      body: reference,
      link: link(row.id),
    });
    await this.activity.add(user, user.organisationId, WORK_ORDER_ENTITY, row.id, 'Job reported', 'STATUS_CHANGE');
    await this.auditLog.record(user, { action: 'workorder.created', entityType: WORK_ORDER_ENTITY, entityId: row.id, careHomeId: home.id });
    return { id: row.id, reference };
  }

  async update(user: RequestUser, id: string, dto: UpdateWorkOrderDto): Promise<WorkOrderDetail> {
    const row = await this.requireRow(user, id);
    this.access.assertHome(user, 'maintenance:edit', row.careHomeId);
    if (row.status === 'VERIFIED' || row.status === 'CANCELLED') throw new ConflictException('This job is finished and can no longer be changed.');
    const updated = await this.prisma.workOrder.update({
      where: { id },
      data: {
        title: dto.title?.trim(),
        description: dto.description?.trim(),
        location: dto.location?.trim(),
        priority: dto.priority as never,
        dueDate: dto.dueDate ? new Date(dto.dueDate) : undefined,
        supplierId: dto.supplierId?.trim(),
        updatedBy: CreatorHelper.resolve(user),
      },
      include: WORK_ORDER_INCLUDE,
    });
    await this.auditLog.record(user, { action: 'workorder.updated', entityType: WORK_ORDER_ENTITY, entityId: id, careHomeId: row.careHomeId });
    return this.detail(user, updated);
  }

  async comments(user: RequestUser, id: string) {
    await this.requireRow(user, id);
    return this.activity.list(user.organisationId, WORK_ORDER_ENTITY, id);
  }

  async addComment(user: RequestUser, id: string, body: string) {
    await this.requireRow(user, id);
    await this.activity.add(user, user.organisationId, WORK_ORDER_ENTITY, id, body);
    return this.activity.list(user.organisationId, WORK_ORDER_ENTITY, id);
  }

  // ── shared with the workflow ──────────────────────────────────────────────
  async requireRow(user: RequestUser, id: string) {
    const row = await this.prisma.workOrder.findFirst({ where: { ...this.visibleTo(user), id }, include: WORK_ORDER_INCLUDE });
    if (!row) throw new NotFoundException('Job not found.');
    return row;
  }

  /** Work orders in the homes the user may view. */
  visibleTo(user: RequestUser) {
    return { ...scopeToOrganisation(user.organisationId), ...this.access.homeFilter(user, 'maintenance:view') };
  }

  /** Builds the full view of a job whose access has already been checked. */
  async detail(user: RequestUser, row: WorkOrderRow & Record<string, any>): Promise<WorkOrderDetail> {
    const today = startOfUtcDay();
    const checklist = parseChecklist(row.checklistResults);
    // Failed inspection items that became corrective actions are remembered on the item by the action's reference.
    const actionReferences = checklist.map((item) => item.followUpReference).filter((reference): reference is string => !!reference && reference.startsWith('ACT-'));
    const [names, linked] = await Promise.all([
      this.userNames([row.assigneeId, row.reportedById, row.verifiedById]),
      actionReferences.length
        ? this.prisma.correctiveAction.findMany({ where: { organisationId: user.organisationId, reference: { in: actionReferences } }, select: { id: true, reference: true, status: true }, orderBy: { createdAt: 'asc' } })
        : Promise.resolve([]),
    ]);
    const status = row.status as WorkOrderStatus;
    const can = (key: Parameters<typeof hasPermission>[1]) => hasPermission(user.access, key, row.careHomeId);
    const isAssignee = row.assigneeId === user.id;
    return {
      ...toWorkOrderSummary(row, names, today),
      description: row.description,
      scheduleId: row.scheduleId,
      startedAt: row.startedAt?.toISOString() ?? null,
      completedAt: row.completedAt?.toISOString() ?? null,
      verifiedByName: row.verifiedById ? (names.get(row.verifiedById) ?? null) : null,
      verifiedAt: row.verifiedAt?.toISOString() ?? null,
      cost: row.cost === null || row.cost === undefined ? null : Number(row.cost.toString()),
      labourHours: row.labourHours ?? null,
      resolutionNotes: row.resolutionNotes,
      checklist,
      inspectionPassed: row.inspectionPassed ?? null,
      supplierId: row.supplierId,
      assetInRepair: row.asset?.status === 'IN_REPAIR',
      actions: linked.map((action): LinkedActionView => ({ id: action.id, reference: action.reference, status: action.status })),
      permissions: {
        canEdit: status !== 'VERIFIED' && status !== 'CANCELLED' && can('maintenance:edit'),
        canAssign: (status === 'REPORTED' || status === 'ASSIGNED') && can('maintenance:assign'),
        canVerify: status === 'COMPLETED' && can('maintenance:verify') && row.assigneeId !== user.id,
        nextSteps: this.nextStepsFor(user, row, can, isAssignee),
        canFollowUp: row.type === 'INSPECTION' && (status === 'COMPLETED' || status === 'VERIFIED') && can('maintenance:edit') && checklist.some((item) => item.result === 'FAIL' && !item.followUpReference),
      },
    };
  }

  /** The steps this person can take now: each step's own permission and the assignee rule applied. */
  private nextStepsFor(user: RequestUser, row: { status: string; careHomeId: string; assigneeId: string | null }, can: (key: Parameters<typeof hasPermission>[1]) => boolean, isAssignee: boolean): WorkOrderStatus[] {
    const status = row.status as WorkOrderStatus;
    const mayWork = can('maintenance:edit') && (isAssignee || can('maintenance:assign'));
    return NEXT_STATUSES[status].filter((next) => {
      if (next === 'ASSIGNED') return can('maintenance:assign');
      if (next === 'VERIFIED') return can('maintenance:verify') && row.assigneeId !== user.id;
      if (next === 'CANCELLED') return can('maintenance:edit');
      if (status === 'COMPLETED' && next === 'IN_PROGRESS') return can('maintenance:verify');
      return mayWork;
    });
  }

  async assertAsset(organisationId: string, assetId: string, careHomeId: string) {
    const asset = await this.prisma.asset.findFirst({ where: scopeToOrganisation(organisationId, { id: assetId }), select: { careHomeId: true, status: true } });
    if (!asset) throw new BadRequestException('That asset does not exist.');
    if (asset.careHomeId && asset.careHomeId !== careHomeId) throw new BadRequestException('That asset belongs to a different care home.');
    if (asset.status === 'RETIRED' || asset.status === 'DISPOSED') throw new BadRequestException('That asset has been retired or disposed of.');
  }

  async userNames(ids: Array<string | null | undefined>): Promise<Map<string, string>> {
    const wanted = [...new Set(ids.filter((id): id is string => !!id && id !== SYSTEM_REPORTER_ID))];
    if (!wanted.length) return new Map();
    const users = await this.prisma.user.findMany({ where: { id: { in: wanted } }, select: { id: true, displayName: true } });
    return new Map(users.map((person) => [person.id, person.displayName]));
  }

  /** Who may carry out jobs in a home: people who hold the edit permission there and are not deactivated. */
  async assertAssignee(organisationId: string, careHomeId: string, assigneeId: string) {
    const person = await this.prisma.user.count({ where: { id: assigneeId, organisationId, accountStatus: { not: 'DEACTIVATED' } } });
    if (!person) throw new BadRequestException('That person does not belong to this organisation.');
    const eligible = await this.access.usersWithPermission(organisationId, 'maintenance:edit', careHomeId);
    if (!eligible.includes(assigneeId)) throw new BadRequestException('That person is not able to carry out maintenance in this care home.');
  }
}
