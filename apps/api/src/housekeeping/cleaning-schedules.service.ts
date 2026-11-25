import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService, Prisma } from '@growthplug-care/db';
import { startOfUtcDay } from '@growthplug-care/shared-utils';
import type { CleaningScheduleView, Paginated, RequestUser } from '@growthplug-care/shared-types';
import { AccessService } from '../access/access.service';
import { AuditService } from '../audit/audit.service';
import { Pagination } from '../common/dto/pagination.dto';
import { CreatorHelper } from '../common/helpers/creator.helper';
import { scopeToOrganisation, searchFilter } from '../common/helpers/organisation-scope.helper';
import { CLEANING_SCHEDULE_ENTITY } from './constants/housekeeping.constants';
import { CreateScheduleDto, ListSchedulesDto, UpdateScheduleDto } from './dto/housekeeping.dto';
import { normaliseChecklist } from './helpers/cleaning-score.helper';
import { SCHEDULE_INCLUDE, toScheduleView } from './helpers/housekeeping.mapper';
import { loadUserNames } from './helpers/user-names.helper';

/** The repeating cleaning rounds each home runs. The daily sweep turns them into checks. */
@Injectable()
export class CleaningSchedulesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly access: AccessService,
    private readonly auditLog: AuditService,
  ) {}

  async list(user: RequestUser, query: ListSchedulesDto): Promise<Paginated<CleaningScheduleView>> {
    const where = {
      ...this.visibleTo(user),
      ...(query.careHomeId ? { careHomeId: query.careHomeId } : {}),
      ...(query.assigneeId ? { assigneeId: query.assigneeId } : {}),
      ...(query.active ? { isActive: query.active === 'true' } : {}),
      ...searchFilter(query.search, ['area', 'title']),
    };
    const [rows, total] = await Promise.all([
      this.prisma.cleaningSchedule.findMany({ where, include: SCHEDULE_INCLUDE, orderBy: [{ isActive: 'desc' }, { nextDueAt: 'asc' }], skip: query.skip, take: query.limit }),
      this.prisma.cleaningSchedule.count({ where }),
    ]);
    const names = await loadUserNames(this.prisma, rows.map((row) => row.assigneeId));
    return Pagination.of(rows.map((row) => toScheduleView(row, names)), total, query) as unknown as Paginated<CleaningScheduleView>;
  }

  async create(user: RequestUser, dto: CreateScheduleDto): Promise<CleaningScheduleView> {
    this.access.assertHome(user, 'housekeeping:create', dto.careHomeId);
    await this.assertHome(user.organisationId, dto.careHomeId);
    if (dto.assigneeId) await this.assertAssignee(user.organisationId, dto.assigneeId, dto.careHomeId);
    const row = await this.prisma.cleaningSchedule.create({
      data: {
        organisationId: user.organisationId,
        careHomeId: dto.careHomeId,
        area: dto.area.trim(),
        title: dto.title.trim(),
        frequencyDays: dto.frequencyDays,
        checklist: normaliseChecklist(dto.checklist) as unknown as Prisma.InputJsonValue,
        assigneeId: dto.assigneeId ?? null,
        nextDueAt: dto.firstDueAt ? startOfUtcDay(new Date(dto.firstDueAt)) : startOfUtcDay(),
        createdBy: CreatorHelper.resolve(user),
      },
      include: SCHEDULE_INCLUDE,
    });
    await this.auditLog.record(user, { action: 'cleaning.schedule.created', entityType: CLEANING_SCHEDULE_ENTITY, entityId: row.id, careHomeId: row.careHomeId });
    return toScheduleView(row, await loadUserNames(this.prisma, [row.assigneeId]));
  }

  async update(user: RequestUser, id: string, dto: UpdateScheduleDto): Promise<CleaningScheduleView> {
    const existing = await this.prisma.cleaningSchedule.findFirst({ where: { ...this.visibleTo(user), id } });
    if (!existing) throw new NotFoundException('Cleaning schedule not found.');
    this.access.assertHome(user, 'housekeeping:edit', existing.careHomeId);
    if (dto.assigneeId) await this.assertAssignee(user.organisationId, dto.assigneeId, existing.careHomeId);
    const row = await this.prisma.cleaningSchedule.update({
      where: { id },
      data: {
        area: dto.area?.trim(),
        title: dto.title?.trim(),
        frequencyDays: dto.frequencyDays,
        checklist: dto.checklist ? (normaliseChecklist(dto.checklist) as unknown as Prisma.InputJsonValue) : undefined,
        assigneeId: dto.clearAssignee ? null : dto.assigneeId,
        nextDueAt: dto.nextDueAt ? startOfUtcDay(new Date(dto.nextDueAt)) : undefined,
        isActive: dto.isActive,
        updatedBy: CreatorHelper.resolve(user),
      },
      include: SCHEDULE_INCLUDE,
    });
    await this.auditLog.record(user, { action: 'cleaning.schedule.updated', entityType: CLEANING_SCHEDULE_ENTITY, entityId: id, careHomeId: row.careHomeId });
    return toScheduleView(row, await loadUserNames(this.prisma, [row.assigneeId]));
  }

  private visibleTo(user: RequestUser) {
    return scopeToOrganisation(user.organisationId, this.access.homeFilter(user, 'housekeeping:view'));
  }

  private async assertHome(organisationId: string, careHomeId: string) {
    const home = await this.prisma.careHome.findFirst({ where: scopeToOrganisation(organisationId, { id: careHomeId }), select: { id: true } });
    if (!home) throw new BadRequestException('That care home does not exist.');
  }

  private async assertAssignee(organisationId: string, assigneeId: string, careHomeId: string) {
    const people = await this.access.usersWithPermission(organisationId, 'housekeeping:create', careHomeId);
    if (!people.includes(assigneeId)) throw new BadRequestException('That person cannot carry out cleaning checks in this home.');
  }
}
