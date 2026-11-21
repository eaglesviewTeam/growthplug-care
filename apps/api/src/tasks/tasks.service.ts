import { BadRequestException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '@growthplug-care/db';
import { startOfUtcDay } from '@growthplug-care/shared-utils';
import { TASK_STATUSES, hasPermission, type Paginated, type RequestUser, type TaskView } from '@growthplug-care/shared-types';
import { AccessService } from '../access/access.service';
import { ActivityService } from '../activity/activity.service';
import { AuditService } from '../audit/audit.service';
import { Pagination } from '../common/dto/pagination.dto';
import { CreatorHelper } from '../common/helpers/creator.helper';
import { enumFilter, scopeToOrganisation, searchFilter } from '../common/helpers/organisation-scope.helper';
import { assertUsersBelongToOrganisation } from '../common/helpers/user-reference.helper';
import { NotificationsService } from '../notifications/notifications.service';
import { ReferenceService } from '../reference/reference.service';
import { AssignTaskDto, CreateTaskDto, ListTasksDto, UpdateTaskStatusDto } from './dto/task.dto';
import type { SystemTaskInput } from './interfaces/system-task.interface';

const INCLUDE = { assignee: { select: { id: true, displayName: true } } } as const;
const OPEN_STATUSES = ['OPEN', 'IN_PROGRESS'] as const;

/** Assignments, status transitions and history for every module's work items. */
@Injectable()
export class TasksService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly access: AccessService,
    private readonly audit: AuditService,
    private readonly references: ReferenceService,
    private readonly notifications: NotificationsService,
    private readonly activity: ActivityService,
  ) {}

  async list(user: RequestUser, query: ListTasksDto): Promise<Paginated<TaskView>> {
    const today = startOfUtcDay();
    // Everyone sees their own tasks; people who can assign work also see their homes' tasks.
    const scope = this.access.scope(user, 'task:assign');
    const visible = scope.all ? {} : { OR: [{ assigneeId: user.id }, { careHomeId: { in: scope.homeIds } }] };
    const where = {
      ...scopeToOrganisation(user.organisationId),
      ...visible,
      ...(query.mine === 'true' ? { assigneeId: user.id } : {}),
      ...(query.assigneeId ? { assigneeId: query.assigneeId } : {}),
      ...(query.careHomeId ? { careHomeId: query.careHomeId } : {}),
      ...enumFilter(query.status, TASK_STATUSES, 'status'),
      ...(query.overdue === 'true' ? { status: { in: [...OPEN_STATUSES] }, dueDate: { lt: today } } : {}),
      ...searchFilter(query.search, ['title', 'reference']),
    };
    const [rows, total] = await Promise.all([
      this.prisma.task.findMany({ where, include: INCLUDE, orderBy: [{ dueDate: 'asc' }, { createdAt: 'desc' }], skip: query.skip, take: query.limit }),
      this.prisma.task.count({ where }),
    ]);
    const homeNames = await this.homeNames(rows.map((row) => row.careHomeId));
    return Pagination.of(rows.map((row) => toView(row, homeNames, today)), total, query) as unknown as Paginated<TaskView>;
  }

  async create(user: RequestUser, dto: CreateTaskDto): Promise<TaskView> {
    this.access.assertHome(user, 'task:create', dto.careHomeId);
    await assertUsersBelongToOrganisation(this.prisma, user.organisationId, [dto.assigneeId]);
    const row = await this.createRecord(user.organisationId, {
      type: 'GENERAL',
      title: dto.title,
      description: dto.description,
      careHomeId: dto.careHomeId,
      assigneeId: dto.assigneeId ?? user.id,
      dueDate: dto.dueDate ? new Date(dto.dueDate) : undefined,
    }, user);
    if (row.assigneeId && row.assigneeId !== user.id) {
      await this.notifications.notify(user.organisationId, [row.assigneeId], { type: 'task.assigned', title: 'A task was assigned to you', body: row.title, link: '/my-tasks' });
    }
    await this.audit.record(user, { action: 'task.created', entityType: 'Task', entityId: row.id, careHomeId: row.careHomeId });
    return toView(row, await this.homeNames([row.careHomeId]), startOfUtcDay());
  }

  async updateStatus(user: RequestUser, id: string, dto: UpdateTaskStatusDto): Promise<TaskView> {
    const task = await this.requireVisible(user, id);
    this.assertCanChange(user, task, 'task:edit');
    if (task.type !== 'GENERAL' && dto.status === 'COMPLETED') {
      throw new BadRequestException('This task completes when its record is submitted.');
    }
    const row = await this.prisma.task.update({
      where: { id },
      data: { status: dto.status, completedAt: dto.status === 'COMPLETED' ? new Date() : null, updatedBy: CreatorHelper.resolve(user) },
      include: INCLUDE,
    });
    await this.activity.add(user, user.organisationId, 'Task', id, `Status changed to ${dto.status.replace('_', ' ').toLowerCase()}`, 'STATUS_CHANGE');
    await this.audit.record(user, { action: 'task.status', entityType: 'Task', entityId: id, careHomeId: row.careHomeId, metadata: { status: dto.status } });
    return toView(row, await this.homeNames([row.careHomeId]), startOfUtcDay());
  }

  async assign(user: RequestUser, id: string, dto: AssignTaskDto): Promise<TaskView> {
    const task = await this.requireVisible(user, id);
    this.access.assertHome(user, 'task:assign', task.careHomeId);
    await assertUsersBelongToOrganisation(this.prisma, user.organisationId, [dto.assigneeId]);
    const row = await this.prisma.task.update({ where: { id }, data: { assigneeId: dto.assigneeId, updatedBy: CreatorHelper.resolve(user) }, include: INCLUDE });
    await this.notifications.notify(user.organisationId, [dto.assigneeId], { type: 'task.assigned', title: 'A task was assigned to you', body: row.title, link: '/my-tasks' });
    await this.audit.record(user, { action: 'task.assigned', entityType: 'Task', entityId: id, careHomeId: row.careHomeId });
    return toView(row, await this.homeNames([row.careHomeId]), startOfUtcDay());
  }

  async comments(user: RequestUser, id: string) {
    await this.requireVisible(user, id);
    return this.activity.list(user.organisationId, 'Task', id);
  }

  async addComment(user: RequestUser, id: string, body: string) {
    await this.requireVisible(user, id);
    await this.activity.add(user, user.organisationId, 'Task', id, body);
    return this.activity.list(user.organisationId, 'Task', id);
  }

  /** Used by other modules to raise work for a person without going through a user request. */
  createRecord(organisationId: string, input: SystemTaskInput, actor?: RequestUser) {
    return this.references.next(organisationId, 'TASK').then((reference) =>
      this.prisma.task.create({
        data: {
          organisationId,
          reference,
          type: input.type,
          title: input.title,
          description: input.description,
          careHomeId: input.careHomeId,
          assigneeId: input.assigneeId,
          dueDate: input.dueDate,
          sourceType: input.sourceType,
          sourceId: input.sourceId,
          createdBy: CreatorHelper.resolve(actor),
        },
        include: INCLUDE,
      }),
    );
  }

  /** Closes the open tasks a record generated, e.g. once its review is submitted. */
  async completeForSource(sourceType: string, sourceId: string, type: SystemTaskInput['type']): Promise<void> {
    await this.prisma.task.updateMany({
      where: { sourceType, sourceId, type, status: { in: [...OPEN_STATUSES] } },
      data: { status: 'COMPLETED', completedAt: new Date() },
    });
  }

  private assertCanChange(user: RequestUser, task: { assigneeId: string | null; careHomeId: string | null }, key: 'task:edit') {
    const isAssignee = task.assigneeId === user.id;
    const canEditHere = hasPermission(user.access, key, task.careHomeId ?? undefined);
    if (!(isAssignee && hasPermission(user.access, key)) && !canEditHere) {
      throw new ForbiddenException('You can only update tasks assigned to you.');
    }
  }

  private async requireVisible(user: RequestUser, id: string) {
    const scope = this.access.scope(user, 'task:assign');
    const row = await this.prisma.task.findFirst({
      where: {
        ...scopeToOrganisation(user.organisationId, { id }),
        ...(scope.all ? {} : { OR: [{ assigneeId: user.id }, { careHomeId: { in: scope.homeIds } }] }),
      },
      include: INCLUDE,
    });
    if (!row) throw new NotFoundException('Task not found.');
    return row;
  }

  private async homeNames(ids: Array<string | null>): Promise<Map<string, string>> {
    const unique = [...new Set(ids.filter((id): id is string => !!id))];
    const homes = await this.prisma.careHome.findMany({ where: { id: { in: unique } }, select: { id: true, name: true } });
    return new Map(homes.map((home) => [home.id, home.name]));
  }
}

function toView(row: any, homeNames: Map<string, string>, today: Date): TaskView {
  return {
    id: row.id,
    reference: row.reference,
    type: row.type,
    title: row.title,
    description: row.description,
    careHomeId: row.careHomeId,
    careHomeName: row.careHomeId ? (homeNames.get(row.careHomeId) ?? null) : null,
    sourceType: row.sourceType,
    sourceId: row.sourceId,
    assigneeId: row.assigneeId,
    assigneeName: row.assignee?.displayName ?? null,
    status: row.status,
    dueDate: row.dueDate?.toISOString() ?? null,
    isOverdue: !!row.dueDate && row.dueDate < today && OPEN_STATUSES.includes(row.status),
    completedAt: row.completedAt?.toISOString() ?? null,
    createdAt: row.createdAt.toISOString(),
  };
}
