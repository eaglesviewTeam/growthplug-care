import { BadRequestException, ConflictException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '@growthplug-care/db';
import { CONTRACT_STATUSES, type ActivityView, type ContractView, type Paginated, type RequestUser } from '@growthplug-care/shared-types';
import { ActivityService } from '../activity/activity.service';
import { AuditService } from '../audit/audit.service';
import { Pagination } from '../common/dto/pagination.dto';
import { CreatorHelper } from '../common/helpers/creator.helper';
import { enumFilter, scopeToOrganisation, searchFilter } from '../common/helpers/organisation-scope.helper';
import { assertUsersBelongToOrganisation } from '../common/helpers/user-reference.helper';
import { ReferenceService } from '../reference/reference.service';
import { CONTRACT_ENTITY, CONTRACT_EXPIRING_DAYS, CONTRACT_REFERENCE_PREFIX } from './constants/business.constants';
import { ListContractsDto, SaveContractDto, TerminateContractDto, UpdateContractDto } from './dto/business.dto';
import { canActOn, homeOrOrganisationWhere } from './helpers/business-scope.helper';
import { HOME_NAME, toContractView } from './helpers/business.mapper';
import { assessContract } from './helpers/contract-status.helper';

const INCLUDE = { ...HOME_NAME, supplier: { select: { name: true } } } as const;
const DAY = 86_400_000;

/** Supplier and service contracts, with notice dates counted back from the end of the term. */
@Injectable()
export class BusinessContractsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly auditLog: AuditService,
    private readonly references: ReferenceService,
    private readonly activity: ActivityService,
  ) {}

  async list(user: RequestUser, query: ListContractsDto): Promise<Paginated<ContractView>> {
    const today = new Date(new Date().setUTCHours(0, 0, 0, 0));
    const soon = new Date(today.getTime() + CONTRACT_EXPIRING_DAYS * DAY);
    const where = {
      ...scopeToOrganisation(user.organisationId),
      ...homeOrOrganisationWhere(user, 'business:view'),
      ...enumFilter(query.status, CONTRACT_STATUSES, 'status'),
      ...(query.careHomeId ? { careHomeId: query.careHomeId } : {}),
      ...(query.supplierId ? { supplierId: query.supplierId } : {}),
      ...(query.ownerId ? { ownerId: query.ownerId } : {}),
      ...(query.expiring === 'true'
        ? { status: { not: 'TERMINATED' as const }, OR: [{ autoRenews: false, endDate: { gte: today, lte: soon } }, { autoRenews: true, renewalDate: { gte: today, lte: soon } }] }
        : {}),
      ...searchFilter(query.search, ['title', 'reference', 'counterparty']),
    };
    const [rows, total] = await Promise.all([
      this.prisma.businessContract.findMany({ where, include: INCLUDE, orderBy: [{ endDate: { sort: 'asc', nulls: 'last' } }, { title: 'asc' }], skip: query.skip, take: query.limit }),
      this.prisma.businessContract.count({ where }),
    ]);
    const owners = await this.ownerNames(rows.map((row) => row.ownerId));
    return Pagination.of(rows.map((row) => toContractView(row, owners, canActOn(user, 'business:edit', row.careHomeId))), total, query) as unknown as Paginated<ContractView>;
  }

  async get(user: RequestUser, id: string): Promise<ContractView> {
    const row = await this.prisma.businessContract.findFirst({ where: { ...scopeToOrganisation(user.organisationId), ...homeOrOrganisationWhere(user, 'business:view'), id }, include: INCLUDE });
    if (!row) throw new NotFoundException('Contract not found.');
    return toContractView(row, await this.ownerNames([row.ownerId]), canActOn(user, 'business:edit', row.careHomeId));
  }

  async create(user: RequestUser, dto: SaveContractDto): Promise<ContractView> {
    if (!canActOn(user, 'business:create', dto.careHomeId ?? null)) throw new ForbiddenException(dto.careHomeId ? 'You do not have access to this care home.' : 'Only organisation-wide finance users can add organisation-wide contracts.');
    await this.assertReferences(user, dto);
    const dates = this.checkedDates(dto.startDate, dto.endDate, dto.renewalDate);
    const status = assessContract({ status: 'ACTIVE', ...dates, noticeDays: dto.noticeDays ?? 30, autoRenews: dto.autoRenews ?? false }, new Date()).status;
    const reference = await this.references.next(user.organisationId, CONTRACT_REFERENCE_PREFIX);
    const row = await this.prisma.businessContract.create({
      data: {
        organisationId: user.organisationId,
        careHomeId: dto.careHomeId ?? null,
        reference,
        title: dto.title.trim(),
        supplierId: dto.supplierId ?? null,
        counterparty: dto.counterparty?.trim() || null,
        startDate: dates.startDate,
        endDate: dates.endDate,
        renewalDate: dates.renewalDate,
        value: dto.value === undefined ? null : dto.value,
        noticeDays: dto.noticeDays ?? 30,
        status,
        ownerId: dto.ownerId ?? null,
        autoRenews: dto.autoRenews ?? false,
        notes: dto.notes?.trim() || null,
        createdBy: CreatorHelper.resolve(user),
      },
    });
    await this.activity.add(user, user.organisationId, CONTRACT_ENTITY, row.id, 'Contract added', 'STATUS_CHANGE');
    await this.auditLog.record(user, { action: 'contract.created', entityType: CONTRACT_ENTITY, entityId: row.id, careHomeId: row.careHomeId });
    return this.get(user, row.id);
  }

  async update(user: RequestUser, id: string, dto: UpdateContractDto): Promise<ContractView> {
    const row = await this.require(user, id);
    if (!canActOn(user, 'business:edit', row.careHomeId)) throw new ForbiddenException('You do not have access to change this contract.');
    if (row.status === 'TERMINATED') throw new ConflictException('A terminated contract cannot be changed.');
    await this.assertReferences(user, dto);
    const dates = this.checkedDates(dto.startDate ?? row.startDate.toISOString(), dto.endDate ?? row.endDate?.toISOString(), dto.renewalDate ?? row.renewalDate?.toISOString());
    const noticeDays = dto.noticeDays ?? row.noticeDays;
    const autoRenews = dto.autoRenews ?? row.autoRenews;
    const status = assessContract({ status: row.status, ...dates, noticeDays, autoRenews }, new Date()).status;
    await this.prisma.businessContract.update({
      where: { id },
      data: {
        title: dto.title?.trim(),
        supplierId: dto.supplierId,
        counterparty: dto.counterparty?.trim(),
        ...dates,
        value: dto.value,
        noticeDays,
        autoRenews,
        ownerId: dto.ownerId,
        notes: dto.notes?.trim(),
        status,
        updatedBy: CreatorHelper.resolve(user),
      },
    });
    await this.auditLog.record(user, { action: 'contract.updated', entityType: CONTRACT_ENTITY, entityId: id, careHomeId: row.careHomeId });
    return this.get(user, id);
  }

  async terminate(user: RequestUser, id: string, dto: TerminateContractDto): Promise<ContractView> {
    const row = await this.require(user, id);
    if (!canActOn(user, 'business:edit', row.careHomeId)) throw new ForbiddenException('You do not have access to change this contract.');
    if (row.status === 'TERMINATED') throw new ConflictException('This contract is already terminated.');
    await this.prisma.businessContract.update({ where: { id }, data: { status: 'TERMINATED', updatedBy: CreatorHelper.resolve(user) } });
    await this.activity.add(user, user.organisationId, CONTRACT_ENTITY, id, `Contract ended: ${dto.reason.trim()}`, 'STATUS_CHANGE');
    await this.auditLog.record(user, { action: 'contract.terminated', entityType: CONTRACT_ENTITY, entityId: id, careHomeId: row.careHomeId });
    return this.get(user, id);
  }

  async activityFor(user: RequestUser, id: string): Promise<ActivityView[]> {
    await this.require(user, id);
    return this.activity.list(user.organisationId, CONTRACT_ENTITY, id);
  }

  async addComment(user: RequestUser, id: string, body: string): Promise<ActivityView[]> {
    await this.require(user, id);
    await this.activity.add(user, user.organisationId, CONTRACT_ENTITY, id, body);
    return this.activity.list(user.organisationId, CONTRACT_ENTITY, id);
  }

  private checkedDates(start: string, end?: string | null, renewal?: string | null) {
    const startDate = new Date(start);
    const endDate = end ? new Date(end) : null;
    const renewalDate = renewal ? new Date(renewal) : null;
    if (endDate && endDate.getTime() < startDate.getTime()) throw new BadRequestException('The end date cannot be before the start date.');
    if (renewalDate && renewalDate.getTime() < startDate.getTime()) throw new BadRequestException('The renewal date cannot be before the start date.');
    return { startDate, endDate, renewalDate };
  }

  private async assertReferences(user: RequestUser, dto: { careHomeId?: string; supplierId?: string; ownerId?: string }) {
    if (dto.careHomeId && !(await this.prisma.careHome.findFirst({ where: scopeToOrganisation(user.organisationId, { id: dto.careHomeId }), select: { id: true } }))) throw new BadRequestException('That care home does not exist.');
    if (dto.supplierId && !(await this.prisma.supplier.findFirst({ where: scopeToOrganisation(user.organisationId, { id: dto.supplierId }), select: { id: true } }))) throw new BadRequestException('That supplier does not exist.');
    await assertUsersBelongToOrganisation(this.prisma, user.organisationId, [dto.ownerId]);
  }

  private async require(user: RequestUser, id: string) {
    const row = await this.prisma.businessContract.findFirst({ where: { ...scopeToOrganisation(user.organisationId), ...homeOrOrganisationWhere(user, 'business:view'), id } });
    if (!row) throw new NotFoundException('Contract not found.');
    return row;
  }

  private async ownerNames(ids: Array<string | null>): Promise<Map<string, string>> {
    const unique = [...new Set(ids.filter((id): id is string => !!id))];
    if (!unique.length) return new Map();
    const users = await this.prisma.user.findMany({ where: { id: { in: unique } }, select: { id: true, displayName: true } });
    return new Map(users.map((entry) => [entry.id, entry.displayName]));
  }
}
