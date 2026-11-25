import { BadRequestException, ConflictException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '@growthplug-care/db';
import {
  APPROVER_TIER_LABELS,
  PURCHASE_REQUEST_STATUSES,
  canApproveTotal,
  fromPence,
  hasPermission,
  requiredApproverTier,
  sumLinesPence,
  toPence,
  type ActivityView,
  type Paginated,
  type PurchaseRequestDetail,
  type PurchaseRequestStatus,
  type PurchaseRequestSummary,
  type RequestUser,
} from '@growthplug-care/shared-types';
import { AccessService } from '../access/access.service';
import { ActivityService } from '../activity/activity.service';
import { AuditService } from '../audit/audit.service';
import { Pagination } from '../common/dto/pagination.dto';
import { CreatorHelper } from '../common/helpers/creator.helper';
import { dateRangeFilter, enumFilter, scopeToOrganisation, searchFilter } from '../common/helpers/organisation-scope.helper';
import { NotificationsService } from '../notifications/notifications.service';
import { ReferenceService } from '../reference/reference.service';
import { TasksService } from '../tasks/tasks.service';
import { APPROVAL_TASK_DUE_DAYS, PURCHASE_REQUEST_ENTITY, PURCHASE_REQUEST_PREFIX } from './constants/procurement.constants';
import { CancelDto, DecideRequestDto, ListRequestsDto, RejectRequestDto, RequestLineDto, SaveRequestDto, UpdateRequestDto } from './dto/procurement.dto';
import { REQUEST_INCLUDE, pounds, toRequestLine, toRequestSummary } from './helpers/procurement.mapper';
import { orderedLineId } from './helpers/line-id.helper';
import { canTransition, isEditable } from './helpers/request-workflow.helper';
import { ProcurementApproversService } from './procurement-approvers.service';

const requestLink = (id: string) => `/procurement/detail/?id=${id}`;

/** Raising, approving and cancelling purchase requests. Ordering and receiving live in the orders service. */
@Injectable()
export class ProcurementRequestsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly access: AccessService,
    private readonly auditLog: AuditService,
    private readonly references: ReferenceService,
    private readonly tasks: TasksService,
    private readonly notifications: NotificationsService,
    private readonly activity: ActivityService,
    private readonly approvers: ProcurementApproversService,
  ) {}

  // ── reading ───────────────────────────────────────────────────────────────
  async list(user: RequestUser, query: ListRequestsDto): Promise<Paginated<PurchaseRequestSummary>> {
    this.assertCanUse(user);
    const approvalFilter = query.approvals === 'true' ? await this.approvalQueue(user) : {};
    const where = {
      ...this.visibleTo(user),
      ...enumFilter(query.status, PURCHASE_REQUEST_STATUSES, 'status'),
      ...dateRangeFilter(query, 'createdAt'),
      ...(query.careHomeId ? { careHomeId: query.careHomeId } : {}),
      ...(query.budgetCategory ? { budgetCategory: query.budgetCategory } : {}),
      ...(query.mine === 'true' ? { requestedById: user.id } : {}),
      ...approvalFilter,
      ...searchFilter(query.search, ['reference', 'title']),
    };
    const [rows, total] = await Promise.all([
      this.prisma.purchaseRequest.findMany({ where, include: REQUEST_INCLUDE, orderBy: [{ createdAt: 'desc' }], skip: query.skip, take: query.limit }),
      this.prisma.purchaseRequest.count({ where }),
    ]);
    const names = await this.userNames(rows.map((row) => row.requestedById));
    return Pagination.of(rows.map((row) => toRequestSummary(row, names)), total, query) as unknown as Paginated<PurchaseRequestSummary>;
  }

  async get(user: RequestUser, id: string): Promise<PurchaseRequestDetail> {
    this.assertCanUse(user);
    const row = await this.prisma.purchaseRequest.findFirst({ where: { ...this.visibleTo(user), id }, include: { ...REQUEST_INCLUDE, lines: { orderBy: { id: 'asc' } }, orders: { include: { supplier: { select: { name: true } } }, orderBy: { createdAt: 'asc' } } } });
    if (!row) throw new NotFoundException('Purchase request not found.');
    const names = await this.userNames([row.requestedById, row.approvedById]);
    const status = row.status as PurchaseRequestStatus;
    const totalPence = toPence(row.totalEstimate.toString());
    const own = row.requestedById === user.id;
    const can = (key: Parameters<typeof hasPermission>[1]) => hasPermission(user.access, key, row.careHomeId);
    const holdsApprove = can('procurement:approve');
    let approveBlockedReason: string | null = null;
    let canApprove = false;
    if (status === 'SUBMITTED' && holdsApprove) {
      if (own) approveBlockedReason = 'You raised this request, so someone else must approve it.';
      else if (!canApproveTotal(await this.approvers.tierFor(user.organisationId, user.id, row.careHomeId), totalPence)) approveBlockedReason = `This is over your approval limit. It needs ${APPROVER_TIER_LABELS[requiredApproverTier(totalPence)].toLowerCase()}.`;
      else canApprove = true;
    }
    const liveOrders = row.orders.filter((order) => order.status !== 'CANCELLED');
    return {
      ...toRequestSummary(row, names),
      justification: row.justification,
      lines: row.lines.map(toRequestLine),
      approvedByName: row.approvedById ? (names.get(row.approvedById) ?? null) : null,
      approvedAt: row.approvedAt?.toISOString() ?? null,
      decisionComments: row.decisionComments,
      orders: row.orders.map((order) => ({ id: order.id, reference: order.reference, status: order.status as never, supplierName: order.supplier.name, total: pounds(order.total) })),
      permissions: {
        canEdit: isEditable(status) && (own || can('procurement:edit')),
        canSubmit: status === 'DRAFT' && row.lines.length > 0 && (own || can('procurement:submit') || can('procurement:edit')),
        canApprove,
        canReject: status === 'SUBMITTED' && !own && can('procurement:reject'),
        canCancel: (status === 'DRAFT' || status === 'SUBMITTED' || (status === 'APPROVED' && !liveOrders.length)) && (own || can('procurement:edit')),
        canOrder: (status === 'APPROVED' || status === 'ORDERED') && can('procurement:create'),
        approveBlockedReason,
      },
    };
  }

  async activityFor(user: RequestUser, id: string): Promise<ActivityView[]> {
    await this.requireVisible(user, id);
    return this.activity.list(user.organisationId, PURCHASE_REQUEST_ENTITY, id);
  }

  async addComment(user: RequestUser, id: string, body: string): Promise<ActivityView[]> {
    await this.requireVisible(user, id);
    await this.activity.add(user, user.organisationId, PURCHASE_REQUEST_ENTITY, id, body);
    return this.activity.list(user.organisationId, PURCHASE_REQUEST_ENTITY, id);
  }

  // ── raising and editing ───────────────────────────────────────────────────
  async create(user: RequestUser, dto: SaveRequestDto): Promise<PurchaseRequestDetail> {
    this.access.assertHome(user, 'procurement:create', dto.careHomeId);
    const home = await this.prisma.careHome.findFirst({ where: scopeToOrganisation(user.organisationId, { id: dto.careHomeId }), select: { id: true } });
    if (!home) throw new BadRequestException('That care home does not exist.');
    const lines = this.cleanLines(dto.lines);
    const reference = await this.references.next(user.organisationId, PURCHASE_REQUEST_PREFIX);
    const row = await this.prisma.purchaseRequest.create({
      data: {
        organisationId: user.organisationId,
        careHomeId: home.id,
        reference,
        title: dto.title.trim(),
        justification: dto.justification?.trim() || null,
        requestedById: user.id,
        totalEstimate: fromPence(sumLinesPence(lines)),
        neededBy: dto.neededBy ? new Date(dto.neededBy) : null,
        budgetCategory: dto.budgetCategory ?? null,
        createdBy: CreatorHelper.resolve(user),
        lines: { create: lines.map((line, position) => ({ id: orderedLineId(position), organisationId: user.organisationId, description: line.description, quantity: line.quantity, unit: line.unit ?? null, unitPrice: line.unitPrice })) },
      },
    });
    await this.activity.add(user, user.organisationId, PURCHASE_REQUEST_ENTITY, row.id, 'Request created', 'STATUS_CHANGE');
    await this.auditLog.record(user, { action: 'purchase_request.created', entityType: PURCHASE_REQUEST_ENTITY, entityId: row.id, careHomeId: row.careHomeId });
    if (dto.submit) return this.submit(user, row.id);
    return this.get(user, row.id);
  }

  async update(user: RequestUser, id: string, dto: UpdateRequestDto): Promise<PurchaseRequestDetail> {
    const row = await this.requireVisible(user, id);
    if (!isEditable(row.status as PurchaseRequestStatus)) throw new ConflictException('Only a draft can be changed.');
    if (row.requestedById !== user.id) this.access.assertHome(user, 'procurement:edit', row.careHomeId);
    const lines = dto.lines ? this.cleanLines(dto.lines) : null;
    await this.prisma.$transaction(async (transaction) => {
      if (lines) {
        await transaction.purchaseRequestLine.deleteMany({ where: { requestId: id } });
        await transaction.purchaseRequestLine.createMany({ data: lines.map((line, position) => ({ id: orderedLineId(position), organisationId: user.organisationId, requestId: id, description: line.description, quantity: line.quantity, unit: line.unit ?? null, unitPrice: line.unitPrice })) });
      }
      await transaction.purchaseRequest.update({
        where: { id },
        data: {
          title: dto.title?.trim(),
          justification: dto.justification?.trim(),
          neededBy: dto.neededBy ? new Date(dto.neededBy) : undefined,
          budgetCategory: dto.budgetCategory,
          ...(lines ? { totalEstimate: fromPence(sumLinesPence(lines)) } : {}),
          updatedBy: CreatorHelper.resolve(user),
        },
      });
    });
    await this.auditLog.record(user, { action: 'purchase_request.updated', entityType: PURCHASE_REQUEST_ENTITY, entityId: id, careHomeId: row.careHomeId });
    return this.get(user, id);
  }

  // ── approval ──────────────────────────────────────────────────────────────
  async submit(user: RequestUser, id: string): Promise<PurchaseRequestDetail> {
    const row = await this.requireVisible(user, id, true);
    this.assertTransition(row.status, 'SUBMITTED');
    if (row.requestedById !== user.id && !hasPermission(user.access, 'procurement:submit', row.careHomeId) && !hasPermission(user.access, 'procurement:edit', row.careHomeId)) {
      throw new ForbiddenException('Only the person who raised this request can send it for approval.');
    }
    if (!row.lines.length) throw new BadRequestException('Add at least one item before sending the request for approval.');
    const totalPence = sumLinesPence(row.lines.map((line) => ({ quantity: line.quantity.toString(), unitPrice: line.unitPrice.toString() })));
    if (totalPence <= 0) throw new BadRequestException('The request has no value. Check the prices.');
    const approverIds = (await this.approvers.approversFor(user.organisationId, row.careHomeId, totalPence)).filter((approverId) => approverId !== row.requestedById);
    if (!approverIds.length) {
      throw new ConflictException(`Nobody is set up to approve a request of this size for this home. It needs ${APPROVER_TIER_LABELS[requiredApproverTier(totalPence)].toLowerCase()}.`);
    }
    await this.prisma.purchaseRequest.update({ where: { id }, data: { status: 'SUBMITTED', submittedAt: new Date(), totalEstimate: fromPence(totalPence), updatedBy: CreatorHelper.resolve(user) } });
    const due = new Date();
    due.setUTCDate(due.getUTCDate() + APPROVAL_TASK_DUE_DAYS);
    for (const approverId of approverIds) {
      await this.tasks.createRecord(user.organisationId, { type: 'PROCUREMENT', title: 'Approve a purchase request', description: row.reference, careHomeId: row.careHomeId, assigneeId: approverId, dueDate: due, sourceType: PURCHASE_REQUEST_ENTITY, sourceId: id }, user);
    }
    await this.notifications.notify(user.organisationId, approverIds, { type: 'procurement.approval_needed', title: 'A purchase request needs your approval', body: row.reference, link: requestLink(id) });
    await this.activity.add(user, user.organisationId, PURCHASE_REQUEST_ENTITY, id, 'Sent for approval', 'STATUS_CHANGE');
    await this.auditLog.record(user, { action: 'purchase_request.submitted', entityType: PURCHASE_REQUEST_ENTITY, entityId: id, careHomeId: row.careHomeId });
    return this.get(user, id);
  }

  async approve(user: RequestUser, id: string, dto: DecideRequestDto): Promise<PurchaseRequestDetail> {
    const row = await this.requireVisible(user, id);
    this.assertTransition(row.status, 'APPROVED');
    this.access.assertHome(user, 'procurement:approve', row.careHomeId);
    if (row.requestedById === user.id) throw new ForbiddenException('You raised this request, so someone else must approve it.');
    const totalPence = toPence(row.totalEstimate.toString());
    if (!canApproveTotal(await this.approvers.tierFor(user.organisationId, user.id, row.careHomeId), totalPence)) {
      throw new ForbiddenException(`This is over your approval limit. It needs ${APPROVER_TIER_LABELS[requiredApproverTier(totalPence)].toLowerCase()}.`);
    }
    await this.decide(user, row, 'APPROVED', dto.comments);
    await this.notifications.notify(user.organisationId, [row.requestedById], { type: 'procurement.approved', title: 'Your purchase request was approved', body: row.reference, link: requestLink(id) });
    return this.get(user, id);
  }

  async reject(user: RequestUser, id: string, dto: RejectRequestDto): Promise<PurchaseRequestDetail> {
    const row = await this.requireVisible(user, id);
    this.assertTransition(row.status, 'REJECTED');
    this.access.assertHome(user, 'procurement:reject', row.careHomeId);
    if (row.requestedById === user.id) throw new ForbiddenException('You raised this request, so someone else must decide it.');
    await this.decide(user, row, 'REJECTED', dto.comments);
    await this.notifications.notify(user.organisationId, [row.requestedById], { type: 'procurement.rejected', title: 'Your purchase request was not approved', body: row.reference, link: requestLink(id) });
    return this.get(user, id);
  }

  async cancel(user: RequestUser, id: string, dto: CancelDto): Promise<PurchaseRequestDetail> {
    const row = await this.requireVisible(user, id);
    this.assertTransition(row.status, 'CANCELLED');
    if (row.requestedById !== user.id) this.access.assertHome(user, 'procurement:edit', row.careHomeId);
    const liveOrders = await this.prisma.purchaseOrder.count({ where: { organisationId: user.organisationId, requestId: id, status: { not: 'CANCELLED' } } });
    if (liveOrders) throw new ConflictException('Cancel the orders raised from this request first.');
    await this.prisma.purchaseRequest.update({ where: { id }, data: { status: 'CANCELLED', updatedBy: CreatorHelper.resolve(user) } });
    await this.tasks.completeForSource(PURCHASE_REQUEST_ENTITY, id, 'PROCUREMENT');
    await this.activity.add(user, user.organisationId, PURCHASE_REQUEST_ENTITY, id, `Cancelled: ${dto.reason.trim()}`, 'STATUS_CHANGE');
    await this.auditLog.record(user, { action: 'purchase_request.cancelled', entityType: PURCHASE_REQUEST_ENTITY, entityId: id, careHomeId: row.careHomeId });
    return this.get(user, id);
  }

  // ── helpers ───────────────────────────────────────────────────────────────
  private async decide(user: RequestUser, row: { id: string; careHomeId: string; reference: string }, status: 'APPROVED' | 'REJECTED', comments?: string) {
    await this.prisma.purchaseRequest.update({
      where: { id: row.id },
      data: { status, approvedById: user.id, approvedAt: new Date(), decisionComments: comments?.trim() || null, updatedBy: CreatorHelper.resolve(user) },
    });
    // Everyone else who was asked no longer needs to.
    await this.tasks.completeForSource(PURCHASE_REQUEST_ENTITY, row.id, 'PROCUREMENT');
    await this.activity.add(user, user.organisationId, PURCHASE_REQUEST_ENTITY, row.id, `${status === 'APPROVED' ? 'Approved' : 'Not approved'}${comments?.trim() ? `: ${comments.trim()}` : ''}`, 'STATUS_CHANGE');
    await this.auditLog.record(user, { action: status === 'APPROVED' ? 'purchase_request.approved' : 'purchase_request.rejected', entityType: PURCHASE_REQUEST_ENTITY, entityId: row.id, careHomeId: row.careHomeId });
  }

  private assertTransition(from: string, to: PurchaseRequestStatus) {
    if (!canTransition(from as PurchaseRequestStatus, to)) throw new ConflictException(`A request that is ${from.toLowerCase().replace('_', ' ')} cannot move to ${to.toLowerCase().replace('_', ' ')}.`);
  }

  private cleanLines(lines: RequestLineDto[]) {
    return lines.map((line) => ({ description: line.description.trim(), quantity: line.quantity, unit: line.unit?.trim() || null, unitPrice: fromPence(toPence(line.unitPrice)) }));
  }

  /** People who can create or view procurement records; the route has no single permission that fits both. */
  private assertCanUse(user: RequestUser) {
    if (!hasPermission(user.access, 'procurement:view') && !hasPermission(user.access, 'procurement:create')) throw new ForbiddenException('You do not have permission to use procurement.');
  }

  /** Everything in homes where the user may view procurement, plus any request they raised themselves. */
  private visibleTo(user: RequestUser) {
    const scope = this.access.scope(user, 'procurement:view');
    const base = scopeToOrganisation(user.organisationId);
    if (scope.all) return base;
    return { ...base, OR: [{ requestedById: user.id }, { careHomeId: { in: scope.homeIds } }] };
  }

  private async approvalQueue(user: RequestUser) {
    const scope = this.access.scope(user, 'procurement:approve');
    if (!scope.all && !scope.homeIds.length) return { id: 'none' };
    return {
      status: 'SUBMITTED' as const,
      requestedById: { not: user.id },
      ...(scope.all ? {} : { careHomeId: { in: scope.homeIds } }),
      ...(await this.approvers.approvalWhere(user.organisationId, user.id)),
    };
  }

  private async requireVisible(user: RequestUser, id: string, withLines = false) {
    this.assertCanUse(user);
    const row = await this.prisma.purchaseRequest.findFirst({ where: { ...this.visibleTo(user), id }, include: { lines: withLines } });
    if (!row) throw new NotFoundException('Purchase request not found.');
    return row as typeof row & { lines: Array<{ quantity: { toString(): string }; unitPrice: { toString(): string } }> };
  }

  private async userNames(ids: Array<string | null>): Promise<Map<string, string>> {
    const unique = [...new Set(ids.filter((id): id is string => !!id))];
    if (!unique.length) return new Map();
    const users = await this.prisma.user.findMany({ where: { id: { in: unique } }, select: { id: true, displayName: true } });
    return new Map(users.map((entry) => [entry.id, entry.displayName]));
  }
}
