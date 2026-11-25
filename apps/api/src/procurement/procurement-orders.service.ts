import { BadRequestException, ConflictException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '@growthplug-care/db';
import {
  APPROVER_TIER_LABELS,
  PURCHASE_ORDER_STATUSES,
  canApproveTotal,
  fromPence,
  hasPermission,
  requiredApproverTier,
  sumLinesPence,
  toPence,
  type ActivityView,
  type Paginated,
  type PurchaseOrderDetail,
  type PurchaseOrderStatus,
  type PurchaseOrderSummary,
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
import { AWAITING_DELIVERY_STATUSES, DEFAULT_DELIVERY_DAYS, DELIVERY_DUE_SOON_DAYS, ORDER_TOLERANCE_PERCENT, PURCHASE_ORDER_ENTITY, PURCHASE_ORDER_PREFIX, PURCHASE_REQUEST_ENTITY, PURCHASE_REQUEST_PREFIX } from './constants/procurement.constants';
import { CancelDto, CreateOrderDto, DirectOrderDto, ListOrdersDto, OrderLineDto, ReceiveGoodsDto, SendOrderDto, UpdateOrderDto } from './dto/procurement.dto';
import { ORDER_INCLUDE, pounds, quantityOf, toOrderLine, toOrderSummary } from './helpers/procurement.mapper';
import { orderedLineId } from './helpers/line-id.helper';
import { applyReceipt } from './helpers/receipt.helper';
import { statusFromOrders, withinApprovedTotal } from './helpers/request-workflow.helper';
import { ProcurementApproversService } from './procurement-approvers.service';
import { ProcurementSuppliersService } from './procurement-suppliers.service';

const DAY = 86_400_000;
const orderLink = (id: string) => `/procurement/orders/detail/?id=${id}`;
const requestLink = (id: string) => `/procurement/detail/?id=${id}`;
const startOfToday = () => new Date(new Date().setUTCHours(0, 0, 0, 0));

type CleanLine = { description: string; quantity: number; unit: string | null; unitPrice: number };

/** Orders to suppliers: made from an approved request or directly, sent, and received against line by line. */
@Injectable()
export class ProcurementOrdersService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly access: AccessService,
    private readonly auditLog: AuditService,
    private readonly references: ReferenceService,
    private readonly notifications: NotificationsService,
    private readonly activity: ActivityService,
    private readonly suppliers: ProcurementSuppliersService,
    private readonly approvers: ProcurementApproversService,
  ) {}

  // ── reading ───────────────────────────────────────────────────────────────
  async list(user: RequestUser, query: ListOrdersDto): Promise<Paginated<PurchaseOrderSummary>> {
    const now = new Date();
    const where = {
      ...this.visibleTo(user),
      ...enumFilter(query.status, PURCHASE_ORDER_STATUSES, 'status'),
      ...dateRangeFilter(query, 'createdAt'),
      ...(query.careHomeId ? { careHomeId: query.careHomeId } : {}),
      ...(query.supplierId ? { supplierId: query.supplierId } : {}),
      ...(query.requestId ? { requestId: query.requestId } : {}),
      ...(query.delivery ? this.deliveryWhere(query.delivery as 'ON_TRACK' | 'DUE_SOON' | 'OVERDUE') : {}),
      ...searchFilter(query.search, ['reference']),
    };
    const [rows, total] = await Promise.all([
      this.prisma.purchaseOrder.findMany({ where, include: ORDER_INCLUDE, orderBy: [{ createdAt: 'desc' }], skip: query.skip, take: query.limit }),
      this.prisma.purchaseOrder.count({ where }),
    ]);
    return Pagination.of(rows.map((row) => toOrderSummary(row, now)), total, query) as unknown as Paginated<PurchaseOrderSummary>;
  }

  async get(user: RequestUser, id: string): Promise<PurchaseOrderDetail> {
    const row = await this.prisma.purchaseOrder.findFirst({ where: { ...this.visibleTo(user), id }, include: { ...ORDER_INCLUDE, receipts: { orderBy: { receivedAt: 'desc' } } } });
    if (!row) throw new NotFoundException('Purchase order not found.');
    const names = await this.userNames(row.receipts.map((receipt) => receipt.receivedById));
    const status = row.status as PurchaseOrderStatus;
    const can = (key: Parameters<typeof hasPermission>[1]) => hasPermission(user.access, key, row.careHomeId);
    return {
      ...toOrderSummary(row),
      notes: row.notes,
      budgetCategory: row.request?.budgetCategory ?? null,
      lines: row.lines.map(toOrderLine),
      receipts: row.receipts.map((receipt) => ({
        id: receipt.id,
        receivedAt: receipt.receivedAt.toISOString(),
        receivedByName: names.get(receipt.receivedById) ?? 'Unknown',
        notes: receipt.notes,
        hasDiscrepancy: receipt.hasDiscrepancy,
        lines: (receipt.lines as Array<{ lineId: string; description: string; quantity: number; issue: string | null }>) ?? [],
      })),
      permissions: {
        canEdit: status === 'DRAFT' && can('procurement:edit'),
        canSend: status === 'DRAFT' && can('procurement:edit'),
        canReceive: (AWAITING_DELIVERY_STATUSES as readonly string[]).includes(status) && can('procurement:edit'),
        canCancel: (status === 'DRAFT' || (status === 'SENT' && !row.receipts.length)) && can('procurement:edit'),
      },
    };
  }

  async activityFor(user: RequestUser, id: string): Promise<ActivityView[]> {
    await this.requireVisible(user, id);
    return this.activity.list(user.organisationId, PURCHASE_ORDER_ENTITY, id);
  }

  async addComment(user: RequestUser, id: string, body: string): Promise<ActivityView[]> {
    await this.requireVisible(user, id);
    await this.activity.add(user, user.organisationId, PURCHASE_ORDER_ENTITY, id, body);
    return this.activity.list(user.organisationId, PURCHASE_ORDER_ENTITY, id);
  }

  // ── making and changing orders ────────────────────────────────────────────
  async create(user: RequestUser, dto: CreateOrderDto): Promise<PurchaseOrderDetail> {
    if (!!dto.requestId === !!dto.direct) throw new BadRequestException('Order from an approved request, or give the details for a direct order, but not both.');
    const supplier = await this.suppliers.requireApproved(user.organisationId, dto.supplierId);
    let lines: CleanLine[];
    let requestRow: { id: string; careHomeId: string; status: string };
    if (dto.requestId) {
      const found = await this.orderableRequest(user, dto.requestId);
      lines = this.cleanLines(dto.lines ?? found.lines.map((line) => ({ description: line.description, quantity: quantityOf(line.quantity), unit: line.unit ?? undefined, unitPrice: pounds(line.unitPrice) })));
      await this.assertWithinApproval(found.id, found.totalEstimate.toString(), sumLinesPence(lines));
      requestRow = found;
    } else {
      const direct = await this.checkedDirect(user, dto);
      lines = this.cleanLines(dto.lines ?? []);
      const totalPence = sumLinesPence(lines);
      await this.assertDirectApproval(user, direct.careHomeId, totalPence);
      requestRow = await this.createDirectRequest(user, direct, lines, totalPence);
    }
    const totalPence = sumLinesPence(lines);
    const reference = await this.references.next(user.organisationId, PURCHASE_ORDER_PREFIX);
    const order = await this.prisma.purchaseOrder.create({
      data: {
        organisationId: user.organisationId,
        careHomeId: requestRow.careHomeId,
        reference,
        requestId: requestRow.id,
        supplierId: supplier.id,
        expectedAt: dto.expectedAt ? new Date(dto.expectedAt) : null,
        total: fromPence(totalPence),
        notes: dto.notes?.trim() || null,
        createdById: user.id,
        createdBy: CreatorHelper.resolve(user),
        lines: { create: lines.map((line, position) => ({ id: orderedLineId(position), organisationId: user.organisationId, description: line.description, quantity: line.quantity, unit: line.unit, unitPrice: line.unitPrice })) },
      },
    });
    if (requestRow.status === 'APPROVED') await this.prisma.purchaseRequest.update({ where: { id: requestRow.id }, data: { status: 'ORDERED' } });
    await this.activity.add(user, user.organisationId, PURCHASE_ORDER_ENTITY, order.id, `Order created for ${supplier.name}`, 'STATUS_CHANGE');
    await this.activity.add(user, user.organisationId, PURCHASE_REQUEST_ENTITY, requestRow.id, `Order ${order.reference} raised`, 'STATUS_CHANGE');
    await this.auditLog.record(user, { action: 'purchase_order.created', entityType: PURCHASE_ORDER_ENTITY, entityId: order.id, careHomeId: order.careHomeId });
    return this.get(user, order.id);
  }

  async update(user: RequestUser, id: string, dto: UpdateOrderDto): Promise<PurchaseOrderDetail> {
    const row = await this.requireVisible(user, id);
    this.access.assertHome(user, 'procurement:edit', row.careHomeId);
    if (row.status !== 'DRAFT') throw new ConflictException('Only a draft order can be changed.');
    if (dto.supplierId) await this.suppliers.requireApproved(user.organisationId, dto.supplierId);
    const lines = dto.lines ? this.cleanLines(dto.lines) : null;
    const totalPence = lines ? sumLinesPence(lines) : null;
    if (lines && row.requestId) {
      const request = await this.prisma.purchaseRequest.findFirst({ where: { id: row.requestId }, select: { totalEstimate: true } });
      if (request) await this.assertWithinApproval(row.requestId, request.totalEstimate.toString(), totalPence ?? 0, id);
    }
    await this.prisma.$transaction(async (transaction) => {
      if (lines) {
        await transaction.purchaseOrderLine.deleteMany({ where: { orderId: id } });
        await transaction.purchaseOrderLine.createMany({ data: lines.map((line, position) => ({ id: orderedLineId(position), organisationId: user.organisationId, orderId: id, description: line.description, quantity: line.quantity, unit: line.unit, unitPrice: line.unitPrice })) });
      }
      await transaction.purchaseOrder.update({
        where: { id },
        data: { supplierId: dto.supplierId, expectedAt: dto.expectedAt ? new Date(dto.expectedAt) : undefined, notes: dto.notes?.trim(), ...(totalPence === null ? {} : { total: fromPence(totalPence) }), updatedBy: CreatorHelper.resolve(user) },
      });
    });
    await this.auditLog.record(user, { action: 'purchase_order.updated', entityType: PURCHASE_ORDER_ENTITY, entityId: id, careHomeId: row.careHomeId });
    return this.get(user, id);
  }

  /** Marks the order as sent to the supplier. Nothing is emailed: the buyer places it however the supplier prefers. */
  async send(user: RequestUser, id: string, dto: SendOrderDto): Promise<PurchaseOrderDetail> {
    const row = await this.requireVisible(user, id);
    this.access.assertHome(user, 'procurement:edit', row.careHomeId);
    if (row.status !== 'DRAFT') throw new ConflictException('This order has already been sent.');
    await this.suppliers.requireApproved(user.organisationId, row.supplierId);
    const orderedAt = new Date();
    const expectedAt = dto.expectedAt ? new Date(dto.expectedAt) : (row.expectedAt ?? new Date(orderedAt.getTime() + DEFAULT_DELIVERY_DAYS * DAY));
    if (expectedAt.getTime() < startOfToday().getTime()) throw new BadRequestException('The expected delivery date cannot be in the past.');
    await this.prisma.purchaseOrder.update({ where: { id }, data: { status: 'SENT', orderedAt, expectedAt, updatedBy: CreatorHelper.resolve(user) } });
    await this.activity.add(user, user.organisationId, PURCHASE_ORDER_ENTITY, id, 'Order sent to the supplier', 'STATUS_CHANGE');
    await this.auditLog.record(user, { action: 'purchase_order.sent', entityType: PURCHASE_ORDER_ENTITY, entityId: id, careHomeId: row.careHomeId });
    return this.get(user, id);
  }

  async cancel(user: RequestUser, id: string, dto: CancelDto): Promise<PurchaseOrderDetail> {
    const row = await this.requireVisible(user, id);
    this.access.assertHome(user, 'procurement:edit', row.careHomeId);
    const received = await this.prisma.goodsReceipt.count({ where: { orderId: id } });
    if (row.status === 'CANCELLED' || row.status === 'RECEIVED' || received) throw new ConflictException('An order that has had goods delivered cannot be cancelled.');
    await this.prisma.purchaseOrder.update({ where: { id }, data: { status: 'CANCELLED', updatedBy: CreatorHelper.resolve(user) } });
    await this.syncRequestStatus(row.requestId);
    await this.activity.add(user, user.organisationId, PURCHASE_ORDER_ENTITY, id, `Order cancelled: ${dto.reason.trim()}`, 'STATUS_CHANGE');
    await this.auditLog.record(user, { action: 'purchase_order.cancelled', entityType: PURCHASE_ORDER_ENTITY, entityId: id, careHomeId: row.careHomeId });
    return this.get(user, id);
  }

  // ── goods received ────────────────────────────────────────────────────────
  async receive(user: RequestUser, id: string, dto: ReceiveGoodsDto): Promise<PurchaseOrderDetail> {
    const order = await this.requireVisible(user, id);
    this.access.assertHome(user, 'procurement:edit', order.careHomeId);
    if (!(AWAITING_DELIVERY_STATUSES as readonly string[]).includes(order.status)) throw new ConflictException('Goods can only be received against an order that has been sent.');
    const receivedAt = dto.receivedAt ? new Date(dto.receivedAt) : new Date();
    if (receivedAt.getTime() > Date.now() + DAY) throw new BadRequestException('The delivery date cannot be in the future.');

    const hasDiscrepancy = await this.prisma.$transaction(async (transaction) => {
      const lines = await transaction.purchaseOrderLine.findMany({ where: { orderId: id }, orderBy: { id: 'asc' } });
      const result = applyReceipt(lines.map((line) => ({ id: line.id, description: line.description, quantity: quantityOf(line.quantity), receivedQuantity: quantityOf(line.receivedQuantity) })), dto.lines.map((line) => ({ lineId: line.lineId, quantity: line.quantity, issue: line.issue })), dto.closeShort === true);
      if (!result.ok || !result.applied) throw new BadRequestException(result.errors.join(' '));
      for (const line of result.applied.lines) {
        const before = lines.find((entry) => entry.id === line.id);
        if (!before || quantityOf(before.receivedQuantity) === line.receivedQuantity) continue;
        // Only update from the quantity we read, so two deliveries entered at once cannot overwrite each other.
        const changed = await transaction.purchaseOrderLine.updateMany({ where: { id: line.id, receivedQuantity: before.receivedQuantity }, data: { receivedQuantity: line.receivedQuantity } });
        if (!changed.count) throw new ConflictException('Another delivery was recorded at the same moment. Reload the order and try again.');
      }
      await transaction.goodsReceipt.create({
        data: { organisationId: user.organisationId, orderId: id, receivedAt, receivedById: user.id, notes: dto.notes?.trim() || null, lines: result.applied.recorded, hasDiscrepancy: result.applied.hasDiscrepancy },
      });
      await transaction.purchaseOrder.update({ where: { id }, data: { status: result.applied.status, updatedBy: CreatorHelper.resolve(user) } });
      return result.applied.hasDiscrepancy;
    });

    await this.syncRequestStatus(order.requestId);
    await this.activity.add(user, user.organisationId, PURCHASE_ORDER_ENTITY, id, `Goods received${hasDiscrepancy ? ' with a problem to check' : ''}${dto.closeShort ? ' (closed short)' : ''}`, 'STATUS_CHANGE');
    await this.notifyDelivery(user, order, hasDiscrepancy);
    await this.auditLog.record(user, { action: 'purchase_order.received', entityType: PURCHASE_ORDER_ENTITY, entityId: id, careHomeId: order.careHomeId, metadata: { hasDiscrepancy } });
    return this.get(user, id);
  }

  // ── helpers ───────────────────────────────────────────────────────────────
  private async notifyDelivery(user: RequestUser, order: { id: string; reference: string; careHomeId: string; requestId: string | null }, hasDiscrepancy: boolean) {
    const request = order.requestId ? await this.prisma.purchaseRequest.findFirst({ where: { id: order.requestId }, select: { id: true, reference: true, requestedById: true } }) : null;
    if (request && request.requestedById !== user.id) {
      await this.notifications.notify(user.organisationId, [request.requestedById], { type: 'procurement.goods_received', title: 'Goods have arrived for your purchase request', body: request.reference, link: requestLink(request.id) });
    }
    if (hasDiscrepancy) {
      const home = await this.prisma.careHome.findFirst({ where: { id: order.careHomeId }, select: { homeManagerId: true } });
      const recipients = [home?.homeManagerId].filter((id): id is string => !!id && id !== user.id);
      await this.notifications.notify(user.organisationId, recipients, { type: 'procurement.delivery_problem', title: 'A delivery has a problem to check', body: order.reference, link: orderLink(order.id) });
    }
  }

  /** Keeps the request's status in line with what has happened to its orders. */
  private async syncRequestStatus(requestId: string | null) {
    if (!requestId) return;
    const request = await this.prisma.purchaseRequest.findFirst({ where: { id: requestId }, select: { status: true } });
    if (!request || !['APPROVED', 'ORDERED', 'PARTIALLY_RECEIVED'].includes(request.status)) return;
    const orders = await this.prisma.purchaseOrder.findMany({ where: { requestId }, select: { status: true } });
    const next = statusFromOrders(orders);
    if (next !== request.status) await this.prisma.purchaseRequest.update({ where: { id: requestId }, data: { status: next } });
  }

  private async orderableRequest(user: RequestUser, requestId: string) {
    const request = await this.prisma.purchaseRequest.findFirst({ where: scopeToOrganisation(user.organisationId, { id: requestId }), include: { lines: { orderBy: { id: 'asc' } } } });
    if (!request) throw new NotFoundException('Purchase request not found.');
    this.access.assertHome(user, 'procurement:create', request.careHomeId);
    if (request.status !== 'APPROVED' && request.status !== 'ORDERED') throw new ConflictException('Only an approved request can be ordered.');
    return request;
  }

  /** A direct order needs the buyer to hold both create and approve rights in the home, and at least one line. */
  private async checkedDirect(user: RequestUser, dto: CreateOrderDto): Promise<DirectOrderDto> {
    const direct = dto.direct;
    if (!direct) throw new BadRequestException('Give the details for a direct order.');
    if (!dto.lines?.length) throw new BadRequestException('Add at least one item to the order.');
    this.access.assertHome(user, 'procurement:create', direct.careHomeId);
    this.access.assertHome(user, 'procurement:approve', direct.careHomeId);
    const home = await this.prisma.careHome.findFirst({ where: scopeToOrganisation(user.organisationId, { id: direct.careHomeId }), select: { id: true } });
    if (!home) throw new BadRequestException('That care home does not exist.');
    return direct;
  }

  /** A direct order is recorded as a request approved by the buyer, so spend and approvals stay traceable. */
  private async createDirectRequest(user: RequestUser, direct: DirectOrderDto, lines: CleanLine[], totalPence: number) {
    const reference = await this.references.next(user.organisationId, PURCHASE_REQUEST_PREFIX);
    const now = new Date();
    const request = await this.prisma.purchaseRequest.create({
      data: {
        organisationId: user.organisationId,
        careHomeId: direct.careHomeId,
        reference,
        title: direct.title.trim(),
        justification: direct.justification?.trim() || null,
        requestedById: user.id,
        status: 'APPROVED',
        totalEstimate: fromPence(totalPence),
        submittedAt: now,
        approvedById: user.id,
        approvedAt: now,
        decisionComments: 'Ordered directly by someone who may approve this amount.',
        budgetCategory: direct.budgetCategory,
        createdBy: CreatorHelper.resolve(user),
        lines: { create: lines.map((line, position) => ({ id: orderedLineId(position), organisationId: user.organisationId, description: line.description, quantity: line.quantity, unit: line.unit, unitPrice: line.unitPrice })) },
      },
    });
    await this.activity.add(user, user.organisationId, PURCHASE_REQUEST_ENTITY, request.id, 'Raised and approved as a direct order', 'STATUS_CHANGE');
    return request;
  }

  private async assertDirectApproval(user: RequestUser, careHomeId: string, totalPence: number) {
    if (!canApproveTotal(await this.approvers.tierFor(user.organisationId, user.id, careHomeId), totalPence)) {
      throw new ForbiddenException(`This is over your approval limit for a direct order. It needs ${APPROVER_TIER_LABELS[requiredApproverTier(totalPence)].toLowerCase()}.`);
    }
  }

  private async assertWithinApproval(requestId: string, approvedTotal: string, newPence: number, exceptOrderId?: string) {
    const others = await this.prisma.purchaseOrder.findMany({ where: { requestId, status: { not: 'CANCELLED' }, ...(exceptOrderId ? { id: { not: exceptOrderId } } : {}) }, select: { total: true } });
    const alreadyOrdered = others.reduce((sum, order) => sum + toPence(order.total.toString()), 0);
    if (!withinApprovedTotal(toPence(approvedTotal), alreadyOrdered, newPence, ORDER_TOLERANCE_PERCENT)) {
      throw new ConflictException(`This order is more than ${ORDER_TOLERANCE_PERCENT}% over what was approved. Raise a new request for the difference.`);
    }
  }

  private cleanLines(lines: OrderLineDto[]): CleanLine[] {
    return lines.map((line) => ({ description: line.description.trim(), quantity: line.quantity, unit: line.unit?.trim() || null, unitPrice: fromPence(toPence(line.unitPrice)) }));
  }

  private deliveryWhere(state: 'ON_TRACK' | 'DUE_SOON' | 'OVERDUE') {
    const today = startOfToday();
    const soon = new Date(today.getTime() + (DELIVERY_DUE_SOON_DAYS + 1) * DAY);
    const awaiting = { status: { in: [...AWAITING_DELIVERY_STATUSES] as never[] } };
    if (state === 'OVERDUE') return { ...awaiting, expectedAt: { lt: today } };
    if (state === 'DUE_SOON') return { ...awaiting, expectedAt: { gte: today, lt: soon } };
    return { ...awaiting, OR: [{ expectedAt: null }, { expectedAt: { gte: soon } }] };
  }

  private visibleTo(user: RequestUser) {
    return { ...scopeToOrganisation(user.organisationId), ...this.access.homeFilter(user, 'procurement:view') };
  }

  private async requireVisible(user: RequestUser, id: string) {
    const row = await this.prisma.purchaseOrder.findFirst({ where: { ...this.visibleTo(user), id } });
    if (!row) throw new NotFoundException('Purchase order not found.');
    return row;
  }

  private async userNames(ids: string[]): Promise<Map<string, string>> {
    const unique = [...new Set(ids)];
    if (!unique.length) return new Map();
    const users = await this.prisma.user.findMany({ where: { id: { in: unique } }, select: { id: true, displayName: true } });
    return new Map(users.map((entry) => [entry.id, entry.displayName]));
  }
}
