import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '@growthplug-care/db';
import { startOfUtcDay } from '@growthplug-care/shared-utils';
import { hasPermission, type DrillPerson, type MissedDrillRow, type Paginated, type PreparednessCheckDetail, type PreparednessCheckSummary, type RequestUser } from '@growthplug-care/shared-types';
import { AccessService } from '../access/access.service';
import { ActionsService } from '../actions/actions.service';
import { ActivityService } from '../activity/activity.service';
import { AuditService } from '../audit/audit.service';
import { Pagination } from '../common/dto/pagination.dto';
import { CreatorHelper } from '../common/helpers/creator.helper';
import { scopeToOrganisation, searchFilter } from '../common/helpers/organisation-scope.helper';
import { NotificationsService } from '../notifications/notifications.service';
import { TasksService } from '../tasks/tasks.service';
import { CHECK_DUE_SOON_DAYS, PREPAREDNESS_CHECK_ENTITY } from './constants/continuity.constants';
import { CreateCheckDto, ListChecksDto, RecordCheckDto, UpdateCheckDto } from './dto/continuity.dto';
import { ContinuityNamesService } from './continuity-names.service';
import { addDays } from './helpers/continuity-due.helper';
import { advanceCheck } from './helpers/preparedness-advance.helper';
import { CHECK_INCLUDE, toCheckSummary, toRecord } from './helpers/continuity.mapper';

/** Recurring drills and tests. Recording a result moves the next due date on and closes the task. */
@Injectable()
export class ContinuityChecksService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly access: AccessService,
    private readonly auditLog: AuditService,
    private readonly notifications: NotificationsService,
    private readonly activity: ActivityService,
    private readonly tasks: TasksService,
    private readonly actions: ActionsService,
    private readonly names: ContinuityNamesService,
  ) {}

  async list(user: RequestUser, query: ListChecksDto): Promise<Paginated<PreparednessCheckSummary>> {
    const now = new Date();
    const today = startOfUtcDay(now);
    const soon = addDays(today, CHECK_DUE_SOON_DAYS + 1);
    const where = {
      ...this.visibleTo(user),
      ...(query.includeInactive === 'true' ? {} : { isActive: true }),
      ...(query.careHomeId ? { careHomeId: query.careHomeId } : {}),
      ...(query.checkType ? { checkType: query.checkType as never } : {}),
      ...(query.mine === 'true' ? { assigneeId: user.id } : {}),
      ...(query.state === 'OVERDUE' ? { nextDueAt: { lt: today } } : {}),
      ...(query.state === 'DUE_SOON' ? { nextDueAt: { gte: today, lt: soon } } : {}),
      ...(query.state === 'ON_TRACK' ? { nextDueAt: { gte: soon } } : {}),
      AND: [searchFilter(query.search, ['title'])],
    };
    const [rows, total] = await Promise.all([
      this.prisma.preparednessCheck.findMany({ where, include: CHECK_INCLUDE, orderBy: [{ nextDueAt: 'asc' }, { title: 'asc' }], skip: query.skip, take: query.limit }),
      this.prisma.preparednessCheck.count({ where }),
    ]);
    const [assignees, outcomes] = await Promise.all([this.names.namesFor(rows.map((row) => row.assigneeId)), this.lastOutcomes(rows.map((row) => row.id))]);
    return Pagination.of(rows.map((row) => toCheckSummary(row, assignees, outcomes.get(row.id) ?? null, now)), total, query) as unknown as Paginated<PreparednessCheckSummary>;
  }

  async get(user: RequestUser, id: string): Promise<PreparednessCheckDetail> {
    const row = await this.requireRow(user, id);
    const records = await this.prisma.preparednessRecord.findMany({ where: { checkId: id }, orderBy: { performedAt: 'desc' }, take: 30, include: { attendance: true } });
    const names = await this.names.namesFor([row.assigneeId, ...records.map((record) => record.performedById)]);
    const people = await this.peopleById(records.flatMap((record) => record.attendance.map((entry) => entry.userId)));
    const summary = toCheckSummary(row, names, (records[0]?.outcome as 'PASS' | 'FAIL' | undefined) ?? null);
    return {
      ...summary,
      records: records.map((record) => toRecord(record, names, people)),
      permissions: { canRecord: row.isActive && hasPermission(user.access, 'continuity:edit', row.careHomeId), canEdit: hasPermission(user.access, 'continuity:edit', row.careHomeId) },
    };
  }

  async create(user: RequestUser, dto: CreateCheckDto): Promise<PreparednessCheckDetail> {
    this.access.assertHome(user, 'continuity:create', dto.careHomeId);
    const home = await this.prisma.careHome.findFirst({ where: scopeToOrganisation(user.organisationId, { id: dto.careHomeId }), select: { id: true } });
    if (!home) throw new BadRequestException('That care home does not exist.');
    if (dto.assigneeId) await this.assertCanRecord(user.organisationId, dto.assigneeId, home.id);
    const row = await this.prisma.preparednessCheck.create({
      data: {
        organisationId: user.organisationId,
        careHomeId: home.id,
        checkType: dto.checkType as never,
        title: dto.title.trim(),
        steps: dto.steps?.trim() || null,
        frequencyDays: dto.frequencyDays,
        nextDueAt: new Date(dto.nextDueAt),
        assigneeId: dto.assigneeId ?? null,
        createdBy: CreatorHelper.resolve(user),
      },
    });
    await this.auditLog.record(user, { action: 'continuity.check.created', entityType: PREPAREDNESS_CHECK_ENTITY, entityId: row.id, careHomeId: home.id });
    return this.get(user, row.id);
  }

  async update(user: RequestUser, id: string, dto: UpdateCheckDto): Promise<PreparednessCheckDetail> {
    const row = await this.requireRow(user, id);
    this.access.assertHome(user, 'continuity:edit', row.careHomeId);
    if (dto.assigneeId) await this.assertCanRecord(user.organisationId, dto.assigneeId, row.careHomeId);
    await this.prisma.preparednessCheck.update({
      where: { id },
      data: {
        title: dto.title?.trim(),
        steps: dto.steps === undefined ? undefined : dto.steps.trim() || null,
        frequencyDays: dto.frequencyDays,
        nextDueAt: dto.nextDueAt ? new Date(dto.nextDueAt) : undefined,
        assigneeId: dto.assigneeId,
        isActive: dto.isActive,
        updatedBy: CreatorHelper.resolve(user),
      },
    });
    await this.auditLog.record(user, { action: 'continuity.check.updated', entityType: PREPAREDNESS_CHECK_ENTITY, entityId: id, careHomeId: row.careHomeId });
    return this.get(user, id);
  }

  /** A check that is no longer needed is switched off, not deleted, so its records stay. */
  async deactivate(user: RequestUser, id: string): Promise<void> {
    const row = await this.requireRow(user, id);
    this.access.assertHome(user, 'continuity:edit', row.careHomeId);
    await this.prisma.preparednessCheck.update({ where: { id }, data: { isActive: false, updatedBy: CreatorHelper.resolve(user) } });
    await this.tasks.completeForSource(PREPAREDNESS_CHECK_ENTITY, id, 'CONTINUITY');
    await this.auditLog.record(user, { action: 'continuity.check.deactivated', entityType: PREPAREDNESS_CHECK_ENTITY, entityId: id, careHomeId: row.careHomeId });
  }

  /** For each active drill, the people recorded as missing from its most recent session. Drills with no one missing are left out. */
  async missedLastDrill(user: RequestUser, careHomeId?: string): Promise<MissedDrillRow[]> {
    const checks = await this.prisma.preparednessCheck.findMany({
      where: { ...this.visibleTo(user), isActive: true, deletedAt: null, ...(careHomeId ? { careHomeId } : {}) },
      include: { careHome: { select: { name: true } } },
      take: 500,
    });
    if (!checks.length) return [];
    const latest = await this.prisma.preparednessRecord.findMany({
      where: { checkId: { in: checks.map((check) => check.id) } },
      orderBy: [{ checkId: 'asc' }, { performedAt: 'desc' }],
      distinct: ['checkId'],
      include: { attendance: true },
    });
    const people = await this.peopleById(latest.flatMap((record) => record.attendance.filter((entry) => !entry.attended).map((entry) => entry.userId)));
    const byCheck = new Map(checks.map((check) => [check.id, check]));
    return latest
      .filter((record) => record.attendance.some((entry) => !entry.attended))
      .map((record) => {
        const check = byCheck.get(record.checkId)!;
        return {
          checkId: check.id, title: check.title, careHomeId: check.careHomeId, careHomeName: check.careHome.name, performedAt: record.performedAt.toISOString(),
          attendedCount: record.attendance.filter((entry) => entry.attended).length,
          absent: record.attendance.filter((entry) => !entry.attended).map((entry) => people.get(entry.userId) ?? { id: entry.userId, name: 'Former colleague', jobTitle: null }),
        };
      })
      .sort((a, b) => b.absent.length - a.absent.length || a.title.localeCompare(b.title));
  }

  /** The staff who work at the check's home: who can be marked as having taken part in a drill. */
  async people(user: RequestUser, id: string): Promise<DrillPerson[]> {
    const row = await this.requireRow(user, id);
    this.access.assertHome(user, 'continuity:edit', row.careHomeId);
    return this.homeStaff(user.organisationId, row.careHomeId);
  }

  private async homeStaff(organisationId: string, careHomeId: string): Promise<DrillPerson[]> {
    const users = await this.prisma.user.findMany({
      where: { organisationId, deletedAt: null, accountStatus: { not: 'DEACTIVATED' }, employmentStatus: 'ACTIVE', assignments: { some: { deletedAt: null, careHomeId } } },
      select: { id: true, displayName: true, jobTitle: true },
      orderBy: { displayName: 'asc' },
      take: 500,
    });
    return users.map((person) => ({ id: person.id, name: person.displayName, jobTitle: person.jobTitle }));
  }

  private async peopleById(ids: string[]): Promise<Map<string, DrillPerson>> {
    const users = ids.length ? await this.prisma.user.findMany({ where: { id: { in: [...new Set(ids)] } }, select: { id: true, displayName: true, jobTitle: true } }) : [];
    return new Map(users.map((person) => [person.id, { id: person.id, name: person.displayName, jobTitle: person.jobTitle }]));
  }

  async record(user: RequestUser, id: string, dto: RecordCheckDto): Promise<PreparednessCheckDetail> {
    const row = await this.requireRow(user, id);
    this.access.assertHome(user, 'continuity:edit', row.careHomeId);
    if (!row.isActive) throw new ConflictException('This check has been switched off.');
    const performedAt = dto.performedAt ? new Date(dto.performedAt) : new Date();
    if (performedAt.getTime() > Date.now() + 86_400_000) throw new BadRequestException('The date of the check cannot be in the future.');
    const outcome = dto.outcome as 'PASS' | 'FAIL';
    // Checked before anything is saved so a missing permission never leaves a half-recorded result.
    if (outcome === 'FAIL' && dto.raiseAction) this.access.assertHome(user, 'correctiveAction:create', row.careHomeId);

    // Only people who work at this home can be named, and nobody can be both at the drill and missing from it.
    const attendedIds = [...new Set(dto.attendedIds ?? [])];
    const absentIds = [...new Set(dto.absentIds ?? [])];
    if (attendedIds.length || absentIds.length) {
      const staff = new Set((await this.homeStaff(user.organisationId, row.careHomeId)).map((person) => person.id));
      if ([...attendedIds, ...absentIds].some((personId) => !staff.has(personId))) throw new BadRequestException('Everyone named must work at this care home.');
      if (attendedIds.some((personId) => absentIds.includes(personId))) throw new BadRequestException('Someone cannot be both at the drill and missing from it.');
    }
    const named = attendedIds.length + absentIds.length > 0;

    const advance = advanceCheck(row, performedAt, outcome);
    await this.prisma.$transaction([
      this.prisma.preparednessRecord.create({
        data: {
          organisationId: user.organisationId, checkId: id, performedAt, performedById: user.id, outcome, notes: dto.notes?.trim() || null, issues: dto.issues?.trim() || null,
          participants: named ? attendedIds.length : dto.participants ?? null,
          attendance: { create: [...attendedIds.map((userId) => ({ organisationId: user.organisationId, userId, attended: true })), ...absentIds.map((userId) => ({ organisationId: user.organisationId, userId, attended: false }))] },
        },
      }),
      this.prisma.preparednessCheck.update({ where: { id }, data: { lastCompletedAt: advance.lastCompletedAt, nextDueAt: advance.nextDueAt, updatedBy: CreatorHelper.resolve(user) } }),
    ]);
    await this.tasks.completeForSource(PREPAREDNESS_CHECK_ENTITY, id, 'CONTINUITY');
    await this.activity.add(user, user.organisationId, PREPAREDNESS_CHECK_ENTITY, id, `${outcome === 'PASS' ? 'Passed' : 'Failed'} on ${performedAt.toISOString().slice(0, 10)}`, 'STATUS_CHANGE');

    if (outcome === 'FAIL') {
      const home = await this.prisma.careHome.findFirst({ where: { id: row.careHomeId }, select: { homeManagerId: true } });
      await this.notifications.notify(user.organisationId, [...(home?.homeManagerId ? [home.homeManagerId] : [])].filter((person) => person !== user.id), {
        type: 'continuity.check_failed',
        title: 'A preparedness check did not pass',
        body: row.title,
        link: '/continuity/?tab=checks',
      });
      if (dto.raiseAction) {
        await this.actions.create(user, {
          careHomeId: row.careHomeId,
          title: `Put right: ${row.title}`.slice(0, 160),
          description: dto.issues?.trim() || `The ${row.title.toLowerCase()} on ${performedAt.toISOString().slice(0, 10)} did not pass.`,
          sourceType: 'MANUAL',
          priority: 'HIGH',
        });
      }
    }
    await this.auditLog.record(user, { action: 'continuity.check.recorded', entityType: PREPAREDNESS_CHECK_ENTITY, entityId: id, careHomeId: row.careHomeId, metadata: { outcome, attended: attendedIds.length, absent: absentIds.length } });
    return this.get(user, id);
  }

  async countOverdue(user: RequestUser, homeIds: string[]): Promise<number> {
    return this.prisma.preparednessCheck.count({ where: { ...this.visibleTo(user), isActive: true, careHomeId: { in: homeIds }, nextDueAt: { lt: startOfUtcDay() } } });
  }

  async countDueSoon(user: RequestUser, homeIds: string[]): Promise<number> {
    const today = startOfUtcDay();
    return this.prisma.preparednessCheck.count({ where: { ...this.visibleTo(user), isActive: true, careHomeId: { in: homeIds }, nextDueAt: { gte: today, lt: addDays(today, CHECK_DUE_SOON_DAYS + 1) } } });
  }

  private visibleTo(user: RequestUser) {
    return { organisationId: user.organisationId, ...this.access.homeFilter(user, 'continuity:view') };
  }

  private async requireRow(user: RequestUser, id: string) {
    const row = await this.prisma.preparednessCheck.findFirst({ where: { ...this.visibleTo(user), id }, include: CHECK_INCLUDE });
    if (!row) throw new NotFoundException('Check not found.');
    return row;
  }

  /** The person who carries a check out must be able to record its result, or the task could never be finished. */
  private async assertCanRecord(organisationId: string, assigneeId: string, careHomeId: string) {
    const holders = await this.access.usersWithPermission(organisationId, 'continuity:edit', careHomeId);
    if (!holders.includes(assigneeId)) throw new BadRequestException('That person cannot record results for this home. Choose someone who can edit continuity records.');
  }

  private async lastOutcomes(checkIds: string[]): Promise<Map<string, 'PASS' | 'FAIL'>> {
    if (!checkIds.length) return new Map();
    const records = await this.prisma.preparednessRecord.findMany({ where: { checkId: { in: checkIds } }, orderBy: { performedAt: 'desc' }, select: { checkId: true, outcome: true } });
    const latest = new Map<string, 'PASS' | 'FAIL'>();
    for (const record of records) if (!latest.has(record.checkId)) latest.set(record.checkId, record.outcome as 'PASS' | 'FAIL');
    return latest;
  }
}
