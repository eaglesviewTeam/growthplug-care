import { ConflictException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '@growthplug-care/db';
import { SUPPLIER_STATUSES, hasPermission, type Paginated, type RequestUser, type SupplierView } from '@growthplug-care/shared-types';
import { ActivityService } from '../activity/activity.service';
import { AuditService } from '../audit/audit.service';
import { Pagination } from '../common/dto/pagination.dto';
import { CreatorHelper } from '../common/helpers/creator.helper';
import { enumFilter, scopeToOrganisation, searchFilter } from '../common/helpers/organisation-scope.helper';
import { NotificationsService } from '../notifications/notifications.service';
import { SUPPLIER_ENTITY } from './constants/procurement.constants';
import { ListSuppliersDto, SaveSupplierDto, SuspendSupplierDto, UpdateSupplierDto } from './dto/procurement.dto';
import { toSupplierView } from './helpers/procurement.mapper';

/** The organisation's supplier list. A supplier must be approved, by someone other than who added it, before it can be ordered from. */
@Injectable()
export class ProcurementSuppliersService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly auditLog: AuditService,
    private readonly activity: ActivityService,
    private readonly notifications: NotificationsService,
  ) {}

  async list(user: RequestUser, query: ListSuppliersDto): Promise<Paginated<SupplierView>> {
    const where = {
      ...scopeToOrganisation(user.organisationId),
      ...enumFilter(query.status, SUPPLIER_STATUSES, 'status'),
      ...(query.category ? { category: query.category } : {}),
      ...searchFilter(query.search, ['name', 'contactName', 'email', 'category']),
    };
    const [rows, total] = await Promise.all([
      this.prisma.supplier.findMany({ where, orderBy: [{ name: 'asc' }], skip: query.skip, take: query.limit }),
      this.prisma.supplier.count({ where }),
    ]);
    const names = await this.userNames(rows.map((row) => row.approvedById));
    return Pagination.of(rows.map((row) => toSupplierView(row, names, this.mayApprove(user, row))), total, query) as unknown as Paginated<SupplierView>;
  }

  async get(user: RequestUser, id: string): Promise<SupplierView> {
    const row = await this.require(user, id);
    const names = await this.userNames([row.approvedById]);
    return toSupplierView(row, names, this.mayApprove(user, row));
  }

  async create(user: RequestUser, dto: SaveSupplierDto): Promise<SupplierView> {
    await this.assertNameFree(user.organisationId, dto.name);
    const row = await this.prisma.supplier.create({
      data: {
        organisationId: user.organisationId,
        name: dto.name.trim(),
        category: dto.category ?? null,
        contactName: dto.contactName?.trim() || null,
        email: dto.email?.trim() || null,
        phone: dto.phone?.trim() || null,
        address: dto.address?.trim() || null,
        rating: dto.rating ?? null,
        paymentTerms: dto.paymentTerms?.trim() || null,
        notes: dto.notes?.trim() || null,
        createdBy: CreatorHelper.resolve(user),
      },
    });
    await this.activity.add(user, user.organisationId, SUPPLIER_ENTITY, row.id, 'Supplier added, waiting for approval', 'STATUS_CHANGE');
    await this.auditLog.record(user, { action: 'supplier.created', entityType: SUPPLIER_ENTITY, entityId: row.id });
    // Told generically: who to approve is anyone holding the permission anywhere, so notify organisation-wide approvers.
    const approvers = await this.organisationApprovers(user.organisationId);
    await this.notifications.notify(user.organisationId, approvers.filter((id) => id !== user.id), {
      type: 'procurement.supplier_pending',
      title: 'A new supplier needs approval',
      body: row.name,
      link: '/procurement/?tab=suppliers',
    });
    return this.get(user, row.id);
  }

  async update(user: RequestUser, id: string, dto: UpdateSupplierDto): Promise<SupplierView> {
    const row = await this.require(user, id);
    if (dto.name && dto.name.trim().toLowerCase() !== row.name.toLowerCase()) await this.assertNameFree(user.organisationId, dto.name, id);
    await this.prisma.supplier.update({
      where: { id },
      data: {
        name: dto.name?.trim(),
        category: dto.category,
        contactName: dto.contactName?.trim(),
        email: dto.email?.trim(),
        phone: dto.phone?.trim(),
        address: dto.address?.trim(),
        rating: dto.rating,
        paymentTerms: dto.paymentTerms?.trim(),
        notes: dto.notes?.trim(),
        updatedBy: CreatorHelper.resolve(user),
      },
    });
    await this.auditLog.record(user, { action: 'supplier.updated', entityType: SUPPLIER_ENTITY, entityId: id });
    return this.get(user, id);
  }

  async approve(user: RequestUser, id: string): Promise<SupplierView> {
    const row = await this.require(user, id);
    if (row.status === 'APPROVED') throw new ConflictException('This supplier is already approved.');
    if (this.creatorOf(row) === user.id) throw new ForbiddenException('A different person must approve a supplier you added.');
    await this.prisma.supplier.update({ where: { id }, data: { status: 'APPROVED', approvedById: user.id, approvedAt: new Date(), updatedBy: CreatorHelper.resolve(user) } });
    await this.activity.add(user, user.organisationId, SUPPLIER_ENTITY, id, row.status === 'SUSPENDED' ? 'Supplier reinstated' : 'Supplier approved', 'STATUS_CHANGE');
    await this.auditLog.record(user, { action: 'supplier.approved', entityType: SUPPLIER_ENTITY, entityId: id });
    return this.get(user, id);
  }

  async suspend(user: RequestUser, id: string, dto: SuspendSupplierDto): Promise<SupplierView> {
    const row = await this.require(user, id);
    if (row.status === 'SUSPENDED') throw new ConflictException('This supplier is already suspended.');
    await this.prisma.supplier.update({ where: { id }, data: { status: 'SUSPENDED', updatedBy: CreatorHelper.resolve(user) } });
    await this.activity.add(user, user.organisationId, SUPPLIER_ENTITY, id, `Supplier suspended: ${dto.reason.trim()}`, 'STATUS_CHANGE');
    const openOrders = await this.prisma.purchaseOrder.count({ where: { organisationId: user.organisationId, supplierId: id, status: { in: ['DRAFT', 'SENT', 'PARTIALLY_RECEIVED'] } } });
    await this.auditLog.record(user, { action: 'supplier.suspended', entityType: SUPPLIER_ENTITY, entityId: id, metadata: { openOrders } });
    return this.get(user, id);
  }

  /** The supplier an order may use: it must exist in the organisation and be approved. */
  async requireApproved(organisationId: string, id: string) {
    const row = await this.prisma.supplier.findFirst({ where: scopeToOrganisation(organisationId, { id }) });
    if (!row) throw new NotFoundException('Supplier not found.');
    if (row.status !== 'APPROVED') throw new ConflictException(`${row.name} is not an approved supplier, so it cannot be ordered from.`);
    return row;
  }

  private async require(user: RequestUser, id: string) {
    const row = await this.prisma.supplier.findFirst({ where: scopeToOrganisation(user.organisationId, { id }) });
    if (!row) throw new NotFoundException('Supplier not found.');
    return row;
  }

  private async assertNameFree(organisationId: string, name: string, exceptId?: string) {
    const clash = await this.prisma.supplier.findFirst({ where: { organisationId, name: { equals: name.trim(), mode: 'insensitive' }, ...(exceptId ? { id: { not: exceptId } } : {}) }, select: { id: true } });
    if (clash) throw new ConflictException('A supplier with that name already exists.');
  }

  private creatorOf(row: { createdBy: unknown }): string | undefined {
    return (row.createdBy as { id?: string } | null)?.id;
  }

  private mayApprove(user: RequestUser, row: { createdBy: unknown }): boolean {
    return hasPermission(user.access, 'procurement:approve') && this.creatorOf(row) !== user.id;
  }

  private async userNames(ids: Array<string | null>): Promise<Map<string, string>> {
    const unique = [...new Set(ids.filter((id): id is string => !!id))];
    if (!unique.length) return new Map();
    const users = await this.prisma.user.findMany({ where: { id: { in: unique } }, select: { id: true, displayName: true } });
    return new Map(users.map((entry) => [entry.id, entry.displayName]));
  }

  private async organisationApprovers(organisationId: string): Promise<string[]> {
    const now = new Date();
    const rows = await this.prisma.userRoleAssignment.findMany({
      where: { organisationId, scopeType: 'ORGANISATION', readOnly: false, OR: [{ expiresAt: null }, { expiresAt: { gt: now } }], role: { deletedAt: null, permissions: { has: 'procurement:approve' } }, user: { accountStatus: 'ACTIVE', deletedAt: null } },
      select: { userId: true },
    });
    return [...new Set(rows.map((row) => row.userId))];
  }
}
