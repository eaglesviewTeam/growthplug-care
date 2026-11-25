import { BadRequestException, ConflictException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '@growthplug-care/db';
import { startOfUtcDay } from '@growthplug-care/shared-utils';
import {
  ASSET_CATEGORY_LABELS,
  ASSET_DUE_SOON_DAYS,
  ASSET_STATUSES,
  ASSET_STATUS_LABELS,
  ENDED_ASSET_STATUSES,
  type AssetCategory,
  type AssetDetail,
  type AssetStats,
  type AssetStatus,
  type AssetSummary,
  type Paginated,
  type RequestUser,
} from '@growthplug-care/shared-types';
import { AccessService } from '../access/access.service';
import { ActivityService } from '../activity/activity.service';
import { AuditService } from '../audit/audit.service';
import { Pagination } from '../common/dto/pagination.dto';
import { CreatorHelper } from '../common/helpers/creator.helper';
import { enumFilter, scopeToOrganisation, searchFilter } from '../common/helpers/organisation-scope.helper';
import { ReferenceService } from '../reference/reference.service';
import { ASSET_ENTITY, ASSET_EXPORT_LIMIT, ASSET_HISTORY_LIMIT, ASSET_REFERENCE_PREFIX, MAX_ASSET_DEPTH } from './constants/asset.constants';
import { ChangeAssetStatusDto, CreateAssetDto, ListAssetsDto, UpdateAssetDto } from './dto/asset.dto';
import { canInAssetHome } from './helpers/asset-access.helper';
import { toCsv } from './helpers/asset-csv.helper';
import { createsCycle } from './helpers/asset-hierarchy.helper';
import { assetStatusError, endsAssetLife } from './helpers/asset-status.helper';
import { SUMMARY_INCLUDE, toAssetSummary, toChild, toWorkOrderView, type AssetRow } from './helpers/asset.mapper';

const ENDED = [...ENDED_ASSET_STATUSES] as never[];
const DAY = 86_400_000;
const toDate = (value: string | undefined) => (value ? new Date(value) : undefined);

/** The asset and premises register: buildings, facilities and equipment, how they relate and what state they are in. */
@Injectable()
export class AssetsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly access: AccessService,
    private readonly auditLog: AuditService,
    private readonly references: ReferenceService,
    private readonly activity: ActivityService,
  ) {}

  // ── reading ───────────────────────────────────────────────────────────────
  async list(user: RequestUser, query: ListAssetsDto): Promise<Paginated<AssetSummary>> {
    const today = startOfUtcDay();
    const where = this.listWhere(user, query, today);
    const [rows, total] = await Promise.all([
      this.prisma.asset.findMany({ where, include: SUMMARY_INCLUDE, orderBy: [{ name: 'asc' }], skip: query.skip, take: query.limit }),
      this.prisma.asset.count({ where }),
    ]);
    const owners = await this.userNames(rows.map((row) => row.ownerId));
    return Pagination.of(rows.map((row) => toAssetSummary(row, owners, today)), total, query) as unknown as Paginated<AssetSummary>;
  }

  async get(user: RequestUser, id: string): Promise<AssetDetail> {
    const row = await this.requireRow(user, id);
    return this.buildDetail(user, row);
  }

  /** Counts for the dashboard, limited to homes the user may see. */
  async stats(user: RequestUser, homeIds: string[]): Promise<AssetStats> {
    const today = startOfUtcDay();
    const soon = new Date(today.getTime() + ASSET_DUE_SOON_DAYS * DAY);
    const base = { AND: [this.visibleTo(user), { careHomeId: { in: homeIds } }] };
    const live = { status: { notIn: ENDED } };
    const [total, inRepair, serviceDueSoon, warrantyExpiring] = await Promise.all([
      this.prisma.asset.count({ where: { ...base, ...live } }),
      this.prisma.asset.count({ where: { ...base, status: 'IN_REPAIR' } }),
      this.prisma.asset.count({ where: { ...base, ...live, nextServiceDue: { lte: soon } } }),
      this.prisma.asset.count({ where: { ...base, ...live, warrantyExpiry: { gte: today, lte: soon } } }),
    ]);
    return { total, inRepair, serviceDueSoon, warrantyExpiring };
  }

  /** The register as CSV for the current filters. Spreadsheet formulas in text are neutralised. */
  async exportCsv(user: RequestUser, query: ListAssetsDto): Promise<{ fileName: string; content: string }> {
    const where = this.listWhere(user, query, startOfUtcDay());
    const rows = await this.prisma.asset.findMany({ where, include: SUMMARY_INCLUDE, orderBy: [{ name: 'asc' }], take: ASSET_EXPORT_LIMIT });
    const owners = await this.userNames(rows.map((row) => row.ownerId));
    const content = toCsv(
      ['Reference', 'Name', 'Category', 'Status', 'Care home', 'Location', 'Manufacturer', 'Model', 'Serial number', 'Purchase date', 'Purchase cost', 'Supplier', 'Warranty expires', 'Condition', 'Last serviced', 'Next service due', 'Owner'],
      rows.map((row) => [
        row.reference, row.name, ASSET_CATEGORY_LABELS[row.category as AssetCategory], ASSET_STATUS_LABELS[row.status as AssetStatus], row.careHome?.name ?? 'Whole organisation', row.location,
        row.manufacturer, row.modelName, row.serialNumber, row.purchaseDate, row.purchaseCost === null ? null : Number(row.purchaseCost.toString()), row.supplierId,
        row.warrantyExpiry, row.condition, row.lastServiceAt, row.nextServiceDue, row.ownerId ? owners.get(row.ownerId) : null,
      ]),
    );
    await this.auditLog.record(user, { action: 'asset.exported', entityType: ASSET_ENTITY, metadata: { rows: rows.length } });
    return { fileName: `assets-${new Date().toISOString().slice(0, 10)}.csv`, content };
  }

  // ── registering and editing ───────────────────────────────────────────────
  async create(user: RequestUser, dto: CreateAssetDto): Promise<AssetDetail> {
    const careHomeId = dto.careHomeId ?? null;
    this.access.assertHome(user, 'asset:create', careHomeId);
    if (careHomeId && !(await this.prisma.careHome.count({ where: scopeToOrganisation(user.organisationId, { id: careHomeId }) }))) throw new BadRequestException('That care home does not exist.');
    if (dto.parentAssetId) await this.assertParent(user.organisationId, dto.parentAssetId, careHomeId);
    if (dto.ownerId) await this.assertPerson(user.organisationId, dto.ownerId);
    const reference = await this.references.next(user.organisationId, ASSET_REFERENCE_PREFIX);
    const row = await this.prisma.asset.create({
      data: {
        organisationId: user.organisationId,
        careHomeId,
        reference,
        category: dto.category as never,
        name: dto.name.trim(),
        location: dto.location?.trim() || null,
        parentAssetId: dto.parentAssetId ?? null,
        manufacturer: dto.manufacturer?.trim() || null,
        modelName: dto.modelName?.trim() || null,
        serialNumber: dto.serialNumber?.trim() || null,
        purchaseDate: toDate(dto.purchaseDate) ?? null,
        purchaseCost: dto.purchaseCost ?? null,
        supplierId: dto.supplierId?.trim() || null,
        warrantyExpiry: toDate(dto.warrantyExpiry) ?? null,
        condition: dto.condition?.trim() || null,
        nextServiceDue: toDate(dto.nextServiceDue) ?? null,
        ownerId: dto.ownerId ?? null,
        notes: dto.notes?.trim() || null,
        createdBy: CreatorHelper.resolve(user),
      },
      include: SUMMARY_INCLUDE,
    });
    await this.activity.add(user, user.organisationId, ASSET_ENTITY, row.id, 'Asset registered', 'STATUS_CHANGE');
    await this.auditLog.record(user, { action: 'asset.created', entityType: ASSET_ENTITY, entityId: row.id, careHomeId });
    return this.buildDetail(user, row);
  }

  async update(user: RequestUser, id: string, dto: UpdateAssetDto): Promise<AssetDetail> {
    const row = await this.requireRow(user, id);
    this.assertCan(user, 'asset:edit', row.careHomeId);
    if (ENDED_ASSET_STATUSES.includes(row.status as AssetStatus)) throw new ConflictException('This asset has been retired or disposed of and can no longer be changed.');
    let parentAssetId: string | null | undefined;
    if (dto.parentAssetId !== undefined) {
      parentAssetId = dto.parentAssetId === '' ? null : dto.parentAssetId;
      if (parentAssetId) {
        await this.assertParent(user.organisationId, parentAssetId, row.careHomeId);
        const chain = await this.parentChain(user.organisationId, parentAssetId);
        if (createsCycle(id, parentAssetId, chain)) throw new BadRequestException('An asset cannot be placed inside itself or inside something it contains.');
      }
    }
    if (dto.ownerId) await this.assertPerson(user.organisationId, dto.ownerId);
    const updated = await this.prisma.asset.update({
      where: { id },
      data: {
        category: dto.category as never,
        name: dto.name?.trim(),
        location: dto.location?.trim(),
        parentAssetId,
        manufacturer: dto.manufacturer?.trim(),
        modelName: dto.modelName?.trim(),
        serialNumber: dto.serialNumber?.trim(),
        purchaseDate: toDate(dto.purchaseDate),
        purchaseCost: dto.purchaseCost,
        supplierId: dto.supplierId?.trim(),
        warrantyExpiry: toDate(dto.warrantyExpiry),
        condition: dto.condition?.trim(),
        nextServiceDue: toDate(dto.nextServiceDue),
        ownerId: dto.ownerId === '' ? null : dto.ownerId,
        notes: dto.notes?.trim(),
        updatedBy: CreatorHelper.resolve(user),
      },
      include: SUMMARY_INCLUDE,
    });
    await this.auditLog.record(user, { action: 'asset.updated', entityType: ASSET_ENTITY, entityId: id, careHomeId: row.careHomeId });
    return this.buildDetail(user, updated);
  }

  /** In use, in repair or out of service need edit rights; retiring or disposing of an asset needs the archive right and a reason. */
  async changeStatus(user: RequestUser, id: string, dto: ChangeAssetStatusDto): Promise<AssetDetail> {
    const row = await this.requireRow(user, id);
    const to = dto.status as AssetStatus;
    this.assertCan(user, endsAssetLife(to) ? 'asset:archive' : 'asset:edit', row.careHomeId);
    const problem = assetStatusError(row.status as AssetStatus, to, dto.reason);
    if (problem) throw new ConflictException(problem);
    const updated = await this.prisma.asset.update({ where: { id }, data: { status: to, updatedBy: CreatorHelper.resolve(user) }, include: SUMMARY_INCLUDE });
    const note = `Status changed from ${ASSET_STATUS_LABELS[row.status as AssetStatus]} to ${ASSET_STATUS_LABELS[to]}${dto.reason?.trim() ? `: ${dto.reason.trim()}` : ''}`;
    await this.activity.add(user, user.organisationId, ASSET_ENTITY, id, note, 'STATUS_CHANGE');
    await this.auditLog.record(user, { action: 'asset.status_changed', entityType: ASSET_ENTITY, entityId: id, careHomeId: row.careHomeId, metadata: { from: row.status, to } });
    return this.buildDetail(user, updated);
  }

  async comments(user: RequestUser, id: string) {
    await this.requireRow(user, id);
    return this.activity.list(user.organisationId, ASSET_ENTITY, id);
  }

  async addComment(user: RequestUser, id: string, body: string) {
    await this.requireRow(user, id);
    await this.activity.add(user, user.organisationId, ASSET_ENTITY, id, body);
    return this.activity.list(user.organisationId, ASSET_ENTITY, id);
  }

  // ── shared ────────────────────────────────────────────────────────────────
  async requireRow(user: RequestUser, id: string) {
    const row = await this.prisma.asset.findFirst({ where: { ...this.visibleTo(user), id }, include: SUMMARY_INCLUDE });
    if (!row) throw new NotFoundException('Asset not found.');
    return row;
  }

  /** Assets in the homes the user may view. Organisation-wide assets are included only for organisation-wide viewers. */
  visibleTo(user: RequestUser) {
    return { ...scopeToOrganisation(user.organisationId), ...this.access.homeFilter(user, 'asset:view') };
  }

  private listWhere(user: RequestUser, query: ListAssetsDto, today: Date) {
    const soon = new Date(today.getTime() + ASSET_DUE_SOON_DAYS * DAY);
    const status = query.status ? enumFilter(query.status, ASSET_STATUSES, 'status') : query.includeEnded === 'true' ? {} : { status: { notIn: ENDED } };
    return {
      ...this.visibleTo(user),
      ...status,
      ...(query.careHomeId ? { careHomeId: query.careHomeId } : {}),
      ...(query.category ? { category: query.category as never } : {}),
      ...(query.ownerId ? { ownerId: query.ownerId } : {}),
      ...(query.parentAssetId ? { parentAssetId: query.parentAssetId } : {}),
      ...(query.location ? { location: { contains: query.location, mode: 'insensitive' as const } } : {}),
      ...(query.serviceDue === 'true' ? { status: { notIn: ENDED }, nextServiceDue: { lte: soon } } : {}),
      ...(query.warrantyExpiring === 'true' ? { status: { notIn: ENDED }, warrantyExpiry: { gte: today, lte: soon } } : {}),
      ...searchFilter(query.search, ['reference', 'name', 'location', 'serialNumber', 'manufacturer']),
    };
  }

  private async buildDetail(user: RequestUser, row: AssetRow & Record<string, any>): Promise<AssetDetail> {
    const today = startOfUtcDay();
    const orderScope = { organisationId: user.organisationId, assetId: row.id, ...this.access.homeFilter(user, 'maintenance:view') };
    const [parent, children, workOrders, serviceHistory, totals, completed] = await Promise.all([
      row.parentAssetId ? this.prisma.asset.findFirst({ where: { ...this.visibleTo(user), id: row.parentAssetId } }) : Promise.resolve(null),
      this.prisma.asset.findMany({ where: { ...this.visibleTo(user), parentAssetId: row.id }, orderBy: { name: 'asc' }, take: 200 }),
      this.prisma.workOrder.findMany({ where: orderScope, orderBy: { createdAt: 'desc' }, take: ASSET_HISTORY_LIMIT }),
      this.prisma.workOrder.findMany({ where: { ...orderScope, status: { in: ['COMPLETED', 'VERIFIED'] } }, orderBy: { completedAt: 'desc' }, take: ASSET_HISTORY_LIMIT }),
      this.prisma.workOrder.aggregate({ where: orderScope, _sum: { cost: true, labourHours: true }, _count: { _all: true } }),
      this.prisma.workOrder.count({ where: { ...orderScope, status: { in: ['COMPLETED', 'VERIFIED'] } } }),
    ]);
    const owners = await this.userNames([row.ownerId]);
    const live = !ENDED_ASSET_STATUSES.includes(row.status as AssetStatus);
    return {
      ...toAssetSummary(row, owners, today),
      manufacturer: row.manufacturer,
      modelName: row.modelName,
      serialNumber: row.serialNumber,
      purchaseDate: row.purchaseDate?.toISOString() ?? null,
      purchaseCost: row.purchaseCost === null ? null : Number(row.purchaseCost.toString()),
      supplierId: row.supplierId,
      notes: row.notes,
      parent: parent ? toChild(parent) : null,
      children: children.map(toChild),
      workOrders: workOrders.map(toWorkOrderView),
      serviceHistory: serviceHistory.map(toWorkOrderView),
      costs: {
        workOrderCount: totals._count._all,
        completedCount: completed,
        totalCost: Number(totals._sum.cost?.toString() ?? 0),
        totalLabourHours: totals._sum.labourHours ?? 0,
      },
      permissions: {
        canEdit: live && canInAssetHome(user, 'asset:edit', row.careHomeId),
        canRetire: live && canInAssetHome(user, 'asset:archive', row.careHomeId),
        canReportFault: live && !!row.careHomeId && canInAssetHome(user, 'maintenance:create', row.careHomeId),
        canAddEvidence: live && canInAssetHome(user, 'evidence:create', row.careHomeId),
      },
    };
  }

  private assertCan(user: RequestUser, key: Parameters<typeof canInAssetHome>[1], careHomeId: string | null) {
    if (!canInAssetHome(user, key, careHomeId)) throw new ForbiddenException(careHomeId ? 'You do not have access to this care home.' : 'Only people with organisation-wide access can change organisation-wide assets.');
  }

  /** A parent must exist, be in use, and sit in the same home as the asset it contains. */
  private async assertParent(organisationId: string, parentId: string, careHomeId: string | null) {
    const parent = await this.prisma.asset.findFirst({ where: scopeToOrganisation(organisationId, { id: parentId }), select: { careHomeId: true, status: true } });
    if (!parent) throw new BadRequestException('The asset it belongs to does not exist.');
    if (parent.careHomeId !== careHomeId) throw new BadRequestException('An asset must be in the same care home as the asset that contains it.');
    if (ENDED_ASSET_STATUSES.includes(parent.status as AssetStatus)) throw new BadRequestException('The asset it belongs to has been retired or disposed of.');
  }

  /** Walks up from an asset to the top, one row at a time, so a loop can be spotted before it is saved. */
  private async parentChain(organisationId: string, startId: string): Promise<Map<string, string | null>> {
    const chain = new Map<string, string | null>();
    let current: string | null = startId;
    for (let depth = 0; current && !chain.has(current) && depth < MAX_ASSET_DEPTH; depth++) {
      const row: { parentAssetId: string | null } | null = await this.prisma.asset.findFirst({ where: scopeToOrganisation(organisationId, { id: current }), select: { parentAssetId: true } });
      chain.set(current, row?.parentAssetId ?? null);
      current = row?.parentAssetId ?? null;
    }
    return chain;
  }

  private async assertPerson(organisationId: string, userId: string) {
    const found = await this.prisma.user.count({ where: { id: userId, organisationId, accountStatus: { not: 'DEACTIVATED' } } });
    if (!found) throw new BadRequestException('That person does not belong to this organisation.');
  }

  private async userNames(ids: Array<string | null>): Promise<Map<string, string>> {
    const wanted = [...new Set(ids.filter((id): id is string => !!id))];
    if (!wanted.length) return new Map();
    const users = await this.prisma.user.findMany({ where: { id: { in: wanted } }, select: { id: true, displayName: true } });
    return new Map(users.map((person) => [person.id, person.displayName]));
  }
}
