import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '@growthplug-care/db';
import { startOfUtcDay } from '@growthplug-care/shared-utils';
import type { MaintenanceScheduleView, Paginated, RequestUser, RiskLevel } from '@growthplug-care/shared-types';
import { AccessService } from '../access/access.service';
import { AuditService } from '../audit/audit.service';
import { Pagination } from '../common/dto/pagination.dto';
import { CreatorHelper } from '../common/helpers/creator.helper';
import { scopeToOrganisation, searchFilter } from '../common/helpers/organisation-scope.helper';
import { SCHEDULE_ENTITY } from './constants/maintenance.constants';
import { CreateScheduleDto, ListSchedulesDto, UpdateScheduleDto } from './dto/schedule.dto';
import { earliestNextDue, isScheduleDue } from './helpers/schedule.helper';
import { parseScheduleChecklist, toChecklistLines } from './helpers/work-order.mapper';
import { MaintenanceService } from './maintenance.service';

const INCLUDE = { careHome: { select: { name: true } }, asset: { select: { name: true } } } as const;

/** Planned (preventive) maintenance: what is checked or serviced, how often, and by whom. */
@Injectable()
export class MaintenanceSchedulesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly access: AccessService,
    private readonly auditLog: AuditService,
    private readonly maintenance: MaintenanceService,
  ) {}

  async list(user: RequestUser, query: ListSchedulesDto): Promise<Paginated<MaintenanceScheduleView>> {
    const today = startOfUtcDay();
    const where = {
      ...this.visibleTo(user),
      ...(query.careHomeId ? { careHomeId: query.careHomeId } : {}),
      ...(query.assetId ? { assetId: query.assetId } : {}),
      ...(query.active === 'true' ? { isActive: true } : query.active === 'false' ? { isActive: false } : {}),
      ...(query.due === 'true' ? { isActive: true, nextDueAt: { lte: today } } : {}),
      ...searchFilter(query.search, ['title']),
    };
    const [rows, total] = await Promise.all([
      this.prisma.maintenanceSchedule.findMany({ where, include: INCLUDE, orderBy: [{ nextDueAt: 'asc' }], skip: query.skip, take: query.limit }),
      this.prisma.maintenanceSchedule.count({ where }),
    ]);
    const names = await this.maintenance.userNames(rows.map((row) => row.assigneeId));
    return Pagination.of(rows.map((row) => this.toView(row, names, today)), total, query) as unknown as Paginated<MaintenanceScheduleView>;
  }

  async create(user: RequestUser, dto: CreateScheduleDto): Promise<MaintenanceScheduleView> {
    this.access.assertHome(user, 'maintenance:edit', dto.careHomeId);
    if (!(await this.prisma.careHome.count({ where: scopeToOrganisation(user.organisationId, { id: dto.careHomeId }) }))) throw new BadRequestException('That care home does not exist.');
    if (dto.assetId) await this.maintenance.assertAsset(user.organisationId, dto.assetId, dto.careHomeId);
    if (dto.assigneeId) await this.maintenance.assertAssignee(user.organisationId, dto.careHomeId, dto.assigneeId);
    const row = await this.prisma.maintenanceSchedule.create({
      data: {
        organisationId: user.organisationId,
        careHomeId: dto.careHomeId,
        assetId: dto.assetId ?? null,
        title: dto.title.trim(),
        description: dto.description?.trim() || null,
        frequencyDays: dto.frequencyDays,
        nextDueAt: new Date(dto.nextDueAt),
        assigneeId: dto.assigneeId ?? null,
        checklist: toChecklistLines(dto.checklist) as never,
        priority: (dto.priority ?? 'MEDIUM') as never,
        createdBy: CreatorHelper.resolve(user),
      },
      include: INCLUDE,
    });
    await this.syncAssetNextService(user.organisationId, row.assetId);
    await this.auditLog.record(user, { action: 'maintenance.schedule_created', entityType: SCHEDULE_ENTITY, entityId: row.id, careHomeId: row.careHomeId });
    return this.toView(row, await this.maintenance.userNames([row.assigneeId]), startOfUtcDay());
  }

  async update(user: RequestUser, id: string, dto: UpdateScheduleDto): Promise<MaintenanceScheduleView> {
    const row = await this.requireRow(user, id);
    this.access.assertHome(user, 'maintenance:edit', row.careHomeId);
    if (dto.assigneeId) await this.maintenance.assertAssignee(user.organisationId, row.careHomeId, dto.assigneeId);
    const updated = await this.prisma.maintenanceSchedule.update({
      where: { id },
      data: {
        title: dto.title?.trim(),
        description: dto.description?.trim(),
        frequencyDays: dto.frequencyDays,
        nextDueAt: dto.nextDueAt ? new Date(dto.nextDueAt) : undefined,
        assigneeId: dto.assigneeId === '' ? null : dto.assigneeId,
        checklist: dto.checklist ? (toChecklistLines(dto.checklist) as never) : undefined,
        priority: dto.priority as never,
        isActive: dto.isActive,
        updatedBy: CreatorHelper.resolve(user),
      },
      include: INCLUDE,
    });
    await this.syncAssetNextService(user.organisationId, updated.assetId);
    await this.auditLog.record(user, { action: 'maintenance.schedule_updated', entityType: SCHEDULE_ENTITY, entityId: id, careHomeId: row.careHomeId });
    return this.toView(updated, await this.maintenance.userNames([updated.assigneeId]), startOfUtcDay());
  }

  /** Turns a schedule off. Jobs already generated carry on; no new ones are raised. */
  async deactivate(user: RequestUser, id: string): Promise<void> {
    const row = await this.requireRow(user, id);
    this.access.assertHome(user, 'maintenance:edit', row.careHomeId);
    await this.prisma.maintenanceSchedule.update({ where: { id }, data: { isActive: false, updatedBy: CreatorHelper.resolve(user) } });
    await this.syncAssetNextService(user.organisationId, row.assetId);
    await this.auditLog.record(user, { action: 'maintenance.schedule_deactivated', entityType: SCHEDULE_ENTITY, entityId: id, careHomeId: row.careHomeId });
  }

  /** An asset's "next service due" follows the earliest date among its active schedules. Assets with none keep what was typed in. */
  async syncAssetNextService(organisationId: string, assetId: string | null): Promise<void> {
    if (!assetId) return;
    const schedules = await this.prisma.maintenanceSchedule.findMany({ where: { organisationId, assetId, isActive: true }, select: { isActive: true, nextDueAt: true } });
    const next = earliestNextDue(schedules);
    if (next) await this.prisma.asset.updateMany({ where: scopeToOrganisation(organisationId, { id: assetId }), data: { nextServiceDue: next } });
  }

  private async requireRow(user: RequestUser, id: string) {
    const row = await this.prisma.maintenanceSchedule.findFirst({ where: { ...this.visibleTo(user), id }, include: INCLUDE });
    if (!row) throw new NotFoundException('Schedule not found.');
    return row;
  }

  private visibleTo(user: RequestUser) {
    return { ...scopeToOrganisation(user.organisationId), ...this.access.homeFilter(user, 'maintenance:view') };
  }

  private toView(
    row: { id: string; careHomeId: string; careHome: { name: string }; assetId: string | null; asset: { name: string } | null; title: string; description: string | null; frequencyDays: number; nextDueAt: Date; assigneeId: string | null; checklist: unknown; priority: string; isActive: boolean },
    names: Map<string, string>,
    today: Date,
  ): MaintenanceScheduleView {
    return {
      id: row.id,
      careHomeId: row.careHomeId,
      careHomeName: row.careHome.name,
      assetId: row.assetId,
      assetName: row.asset?.name ?? null,
      title: row.title,
      description: row.description,
      frequencyDays: row.frequencyDays,
      nextDueAt: row.nextDueAt.toISOString(),
      assigneeId: row.assigneeId,
      assigneeName: row.assigneeId ? (names.get(row.assigneeId) ?? null) : null,
      checklist: parseScheduleChecklist(row.checklist),
      priority: row.priority as RiskLevel,
      isActive: row.isActive,
      isDue: row.isActive && isScheduleDue(row.nextDueAt, today),
    };
  }
}
