import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '@growthplug-care/db';
import { activityState, careClock, type CareActivityView, type CareDailyLogView, type CareDay, type Paginated, type RequestUser } from '@growthplug-care/shared-types';
import { AccessService } from '../access/access.service';
import { AuditService } from '../audit/audit.service';
import { Pagination } from '../common/dto/pagination.dto';
import { dateRangeFilter, enumFilter, scopeToOrganisation } from '../common/helpers/organisation-scope.helper';
import { CareResidentService } from './care-resident.service';
import { CareScopeService } from './care-scope.service';
import { CARED_FOR_RESIDENT_STATUSES, CARE_ACCESS_ACTIONS, IN_USE_PLAN_STATUSES } from './constants/care.constants';
import { CareActivityDto, ListDailyLogDto, LogCareActivityDto } from './dto/care-daily.dto';
import { RESIDENT_REF_INCLUDE, residentName, toResidentRef } from './helpers/care.mapper';

const toActivity = (row: { id: string; title: string; instructions: string | null; dueTime: string | null; days: number[] }): CareActivityView => ({ id: row.id, title: row.title, instructions: row.instructions, dueTime: row.dueTime, days: row.days });

/** The daily activities a care plan prescribes, and what carers record against them. */
@Injectable()
export class CareDailyService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly access: AccessService,
    private readonly auditLog: AuditService,
    private readonly residents: CareResidentService,
    private readonly scope: CareScopeService,
  ) {}

  async planActivities(user: RequestUser, planId: string): Promise<CareActivityView[]> {
    await this.requirePlan(user, planId, 'clinical:view');
    const rows = await this.prisma.careActivity.findMany({ where: { carePlanId: planId, isActive: true }, orderBy: [{ dueTime: 'asc' }, { title: 'asc' }] });
    return rows.map(toActivity);
  }

  /** Activities are part of the plan, so they change only while it is a draft and take effect on approval. */
  async saveActivity(user: RequestUser, planId: string, dto: CareActivityDto, id?: string): Promise<CareActivityView[]> {
    const plan = await this.requireDraft(user, planId);
    const data = { title: dto.title.trim(), instructions: dto.instructions?.trim() || null, dueTime: dto.dueTime ?? null, days: [...dto.days].sort() };
    if (id) {
      if (!(await this.prisma.careActivity.count({ where: { id, carePlanId: planId } }))) throw new NotFoundException('Activity not found.');
      await this.prisma.careActivity.update({ where: { id }, data });
    } else await this.prisma.careActivity.create({ data: { ...data, organisationId: plan.organisationId, careHomeId: plan.careHomeId, residentId: plan.residentId, carePlanId: planId } });
    await this.auditLog.record(user, { action: 'care.activity.saved', entityType: 'CarePlan', entityId: planId, careHomeId: plan.careHomeId });
    return this.planActivities(user, planId);
  }

  async removeActivity(user: RequestUser, planId: string, id: string): Promise<CareActivityView[]> {
    const plan = await this.requireDraft(user, planId);
    await this.prisma.careActivity.deleteMany({ where: { id, carePlanId: planId } });
    await this.auditLog.record(user, { action: 'care.activity.removed', entityType: 'CarePlan', entityId: planId, careHomeId: plan.careHomeId });
    return this.planActivities(user, planId);
  }

  /** The residents the person is responsible for on a day, with what is to be done for each. */
  async myDay(user: RequestUser, requested?: string): Promise<CareDay> {
    const clock = careClock(new Date());
    const date = requested ?? clock.date;
    const ids = await this.scope.assignedResidentIds(user);
    const residents = await this.prisma.resident.findMany({
      where: { organisationId: user.organisationId as string, id: { in: ids }, status: { in: [...CARED_FOR_RESIDENT_STATUSES] as never[] }, ...this.access.homeFilter(user, 'clinical:create') },
      include: RESIDENT_REF_INCLUDE,
      orderBy: [{ lastName: 'asc' }],
    });
    const weekday = new Date(`${date}T00:00:00Z`).getUTCDay();
    const activities = await this.prisma.careActivity.findMany({
      where: { residentId: { in: residents.map((row) => row.id) }, isActive: true, days: { has: weekday }, carePlan: { status: { in: IN_USE_PLAN_STATUSES as never[] }, deletedAt: null } },
      include: { logs: { where: { careDate: new Date(date) } } },
      orderBy: [{ dueTime: 'asc' }, { title: 'asc' }],
    });
    return {
      date,
      residents: residents.map((resident) => ({
        resident: toResidentRef(resident),
        activities: activities
          .filter((row) => row.residentId === resident.id)
          .map((row) => {
            const log = row.logs[0];
            return { ...toActivity(row), state: activityState(row.dueTime, date, log?.outcome, clock), note: log?.note ?? null, recordedById: log?.recordedById ?? null, recordedByName: log?.recordedByName ?? null, recordedAt: log?.recordedAt.toISOString() ?? null };
          }),
      })),
    };
  }

  /** One record per activity per day. The person who made it can correct it; nobody overwrites another's. */
  async log(user: RequestUser, activityId: string, dto: LogCareActivityDto): Promise<CareDay> {
    const activity = await this.prisma.careActivity.findFirst({ where: { ...scopeToOrganisation(user.organisationId as string, { id: activityId }), isActive: true, carePlan: { status: { in: IN_USE_PLAN_STATUSES as never[] } } } });
    if (!activity) throw new NotFoundException('Activity not found.');
    await this.residents.require(user, activity.residentId, 'clinical:create', CARED_FOR_RESIDENT_STATUSES);
    const clock = careClock(new Date());
    const date = dto.date ?? clock.date;
    const yesterday = new Date(Date.parse(clock.date) - 86_400_000).toISOString().slice(0, 10);
    if (date !== clock.date && date !== yesterday) throw new BadRequestException('Care can be recorded for today or yesterday only.');
    if (!activity.days.includes(new Date(`${date}T00:00:00Z`).getUTCDay())) throw new BadRequestException('This activity is not planned for that day.');
    if (dto.outcome !== 'DONE' && (dto.note?.trim().length ?? 0) < 3) throw new BadRequestException('Say why it was not done.');
    const careDate = new Date(date);
    const existing = await this.prisma.careActivityLog.findUnique({ where: { activityId_careDate: { activityId, careDate } } });
    if (existing && existing.recordedById !== user.id) throw new ConflictException(`${existing.recordedByName} has already recorded this.`);
    const data = { outcome: dto.outcome, note: dto.note?.trim() || null, recordedById: user.id, recordedByName: user.name, recordedAt: new Date() };
    await this.prisma.careActivityLog.upsert({ where: { activityId_careDate: { activityId, careDate } }, create: { ...data, organisationId: activity.organisationId, careHomeId: activity.careHomeId, residentId: activity.residentId, activityId, careDate }, update: data });
    await this.residents.log(user, activity.residentId, CARE_ACCESS_ACTIONS.careRecorded);
    return this.myDay(user, date);
  }

  async dailyLog(user: RequestUser, query: ListDailyLogDto): Promise<Paginated<CareDailyLogView>> {
    const where = {
      ...scopeToOrganisation(user.organisationId as string, {}),
      ...this.access.homeFilter(user, 'clinical:view'),
      ...(await this.scope.records(user)),
      ...enumFilter(query.outcome, ['DONE', 'NOT_DONE', 'REFUSED'], 'outcome'),
      ...dateRangeFilter(query, 'careDate'),
      ...(query.careHomeId ? { careHomeId: query.careHomeId } : {}),
      ...(query.residentId ? { residentId: query.residentId } : {}),
    };
    const [rows, total] = await Promise.all([
      this.prisma.careActivityLog.findMany({ where: where as never, include: { activity: { select: { title: true } } }, orderBy: { recordedAt: 'desc' }, skip: query.skip, take: query.limit }),
      this.prisma.careActivityLog.count({ where: where as never }),
    ]);
    const people = await this.prisma.resident.findMany({ where: { id: { in: rows.map((row) => row.residentId) } }, select: { id: true, firstName: true, lastName: true } });
    const names = new Map(people.map((row) => [row.id, residentName(row)]));
    const data = rows.map((row) => ({ id: row.id, residentId: row.residentId, residentName: names.get(row.residentId) ?? 'Unknown', activityTitle: row.activity.title, careDate: row.careDate.toISOString().slice(0, 10), outcome: row.outcome, note: row.note, recordedById: row.recordedById, recordedByName: row.recordedByName, recordedAt: row.recordedAt.toISOString() }));
    return Pagination.of(data, total, query) as unknown as Paginated<CareDailyLogView>;
  }

  // ── helpers ───────────────────────────────────────────────────────────────
  private async requirePlan(user: RequestUser, id: string, key: 'clinical:view' | 'clinical:edit') {
    const row = await this.prisma.carePlan.findFirst({ where: { ...scopeToOrganisation(user.organisationId as string, { id }), ...this.access.homeFilter(user, key), ...(await this.scope.records(user)) } });
    if (!row) throw new NotFoundException('Care plan not found.');
    return row;
  }

  private async requireDraft(user: RequestUser, planId: string) {
    const plan = await this.requirePlan(user, planId, 'clinical:edit');
    if (plan.status !== 'DRAFT') throw new ConflictException('Daily activities change with the plan. Write a new version to change them.');
    return plan;
  }
}
