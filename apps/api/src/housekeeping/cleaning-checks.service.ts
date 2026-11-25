import { BadRequestException, ConflictException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService, Prisma } from '@growthplug-care/db';
import { startOfUtcDay } from '@growthplug-care/shared-utils';
import { CLEANING_CHECK_FILTERS, hasPermission, type CleaningCheckDetail, type CleaningCheckSummary, type LinkedActionView, type Paginated, type RequestUser } from '@growthplug-care/shared-types';
import { AccessService } from '../access/access.service';
import { ActionsService } from '../actions/actions.service';
import { ActivityService } from '../activity/activity.service';
import { AuditService } from '../audit/audit.service';
import { Pagination } from '../common/dto/pagination.dto';
import { CreatorHelper } from '../common/helpers/creator.helper';
import { enumFilter, dateRangeFilter, scopeToOrganisation, searchFilter } from '../common/helpers/organisation-scope.helper';
import { TasksService } from '../tasks/tasks.service';
import { CLEANING_CHECK_ENTITY, CLEANING_PASS_MARK, DAY_MS } from './constants/housekeeping.constants';
import { CompleteCheckDto, CreateSpotCheckDto, ListChecksDto, RaiseCheckActionDto, VerifyCheckDto } from './dto/housekeeping.dto';
import { applyAnswers, blankResults, normaliseChecklist, scoreCheck } from './helpers/cleaning-score.helper';
import { CHECK_INCLUDE, toCheckSummary, toChecklist, toResults } from './helpers/housekeeping.mapper';
import { loadUserNames } from './helpers/user-names.helper';
import type { CleaningAnswer } from './interfaces/cleaning.interface';

/** Carrying out, verifying and following up cleaning checks. The daily sweep creates the scheduled ones. */
@Injectable()
export class CleaningChecksService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly access: AccessService,
    private readonly auditLog: AuditService,
    private readonly activity: ActivityService,
    private readonly tasks: TasksService,
    private readonly actions: ActionsService,
  ) {}

  async list(user: RequestUser, query: ListChecksDto): Promise<Paginated<CleaningCheckSummary>> {
    const today = startOfUtcDay();
    const tomorrow = new Date(today.getTime() + DAY_MS);
    const state = query.status;
    const where: Prisma.CleaningCheckWhereInput = {
      ...this.visibleTo(user),
      ...(state ? this.stateFilter(state, today) : {}),
      ...dateRangeFilter(query, 'scheduledFor'),
      ...(query.careHomeId ? { careHomeId: query.careHomeId } : {}),
      ...(query.scheduleId ? { scheduleId: query.scheduleId } : {}),
      ...(query.spotChecks ? { isSpotCheck: query.spotChecks === 'true' } : {}),
      ...(query.today === 'true' ? { scheduledFor: { gte: today, lt: tomorrow } } : {}),
      AND: [
        ...(query.mine === 'true' ? [{ OR: [{ schedule: { assigneeId: user.id } }, { completedById: user.id }] }] : []),
        searchFilter(query.search, ['area']),
      ],
    };
    const [rows, total] = await Promise.all([
      this.prisma.cleaningCheck.findMany({ where, include: CHECK_INCLUDE, orderBy: [{ scheduledFor: 'desc' }, { createdAt: 'desc' }], skip: query.skip, take: query.limit }),
      this.prisma.cleaningCheck.count({ where }),
    ]);
    const names = await loadUserNames(this.prisma, rows.flatMap((row) => [row.schedule?.assigneeId, row.completedById]));
    return Pagination.of(rows.map((row) => toCheckSummary(row, names, today)), total, query) as unknown as Paginated<CleaningCheckSummary>;
  }

  async get(user: RequestUser, id: string): Promise<CleaningCheckDetail> {
    const row = await this.requireRow(user, id);
    const today = startOfUtcDay();
    const names = await loadUserNames(this.prisma, [row.schedule?.assigneeId, row.completedById, row.verifiedById]);
    const linked = await this.prisma.correctiveAction.findMany({ where: { organisationId: user.organisationId, sourceId: id, sourceTitle: { startsWith: 'Cleaning check' } }, select: { id: true, reference: true, status: true }, orderBy: { createdAt: 'asc' } });
    const actions: LinkedActionView[] = linked.map((action) => ({ id: action.id, reference: action.reference, status: action.status }));
    const summary = toCheckSummary(row, names, today);
    return {
      ...summary,
      results: toResults(row.results),
      notes: row.notes,
      verifiedByName: row.verifiedById ? (names.get(row.verifiedById) ?? null) : null,
      passMark: CLEANING_PASS_MARK,
      actions,
      permissions: {
        canComplete: this.canComplete(user, row),
        canVerify: !!row.completedAt && !row.verifiedAt && row.completedById !== user.id && hasPermission(user.access, 'housekeeping:verify', row.careHomeId),
        canRaiseAction: !!row.completedAt && row.passed === false && hasPermission(user.access, 'correctiveAction:create', row.careHomeId),
      },
    };
  }

  /** An ad hoc check, for example by a manager walking the home. It is completed like any other. */
  async createSpotCheck(user: RequestUser, dto: CreateSpotCheckDto): Promise<CleaningCheckDetail> {
    this.access.assertHome(user, 'housekeeping:create', dto.careHomeId);
    const home = await this.prisma.careHome.findFirst({ where: scopeToOrganisation(user.organisationId, { id: dto.careHomeId }), select: { id: true } });
    if (!home) throw new BadRequestException('That care home does not exist.');
    let checklist = dto.checklist?.length ? normaliseChecklist(dto.checklist) : [];
    let scheduleId: string | null = null;
    if (dto.scheduleId) {
      const schedule = await this.prisma.cleaningSchedule.findFirst({ where: scopeToOrganisation(user.organisationId, { id: dto.scheduleId, careHomeId: dto.careHomeId }) });
      if (!schedule) throw new BadRequestException('That cleaning schedule does not exist in this home.');
      checklist = toChecklist(schedule.checklist);
      scheduleId = schedule.id;
    }
    if (!checklist.length) throw new BadRequestException('Add at least one line to check, or choose a schedule to copy.');
    const row = await this.prisma.cleaningCheck.create({
      data: {
        organisationId: user.organisationId,
        careHomeId: dto.careHomeId,
        scheduleId,
        area: dto.area.trim(),
        scheduledFor: new Date(),
        results: blankResults(checklist) as unknown as Prisma.InputJsonValue,
        isSpotCheck: true,
        createdBy: CreatorHelper.resolve(user),
      },
    });
    await this.activity.add(user, user.organisationId, CLEANING_CHECK_ENTITY, row.id, 'Spot check started', 'STATUS_CHANGE');
    await this.auditLog.record(user, { action: 'cleaning.check.spot_created', entityType: CLEANING_CHECK_ENTITY, entityId: row.id, careHomeId: row.careHomeId });
    return this.get(user, row.id);
  }

  async complete(user: RequestUser, id: string, dto: CompleteCheckDto): Promise<CleaningCheckDetail> {
    const row = await this.requireRow(user, id);
    this.access.assertHome(user, 'housekeeping:create', row.careHomeId);
    if (row.completedAt) throw new ConflictException('This check has already been completed.');
    if (!this.canComplete(user, row)) throw new ForbiddenException('This check is assigned to someone else.');
    const merged = applyAnswers(toResults(row.results), dto.answers as CleaningAnswer[]);
    const { score, passed, failedCritical } = scoreCheck(merged);
    if (score === null) throw new BadRequestException('Answer at least one line as pass or fail.');
    await this.prisma.cleaningCheck.update({
      where: { id },
      data: { results: merged as unknown as Prisma.InputJsonValue, score, passed, completedAt: new Date(), completedById: user.id, notes: dto.notes?.trim() || null, updatedBy: CreatorHelper.resolve(user) },
    });
    await this.tasks.completeForSource(CLEANING_CHECK_ENTITY, id, 'HOUSEKEEPING');
    const summary = passed ? `Completed: passed with ${score}%` : `Completed: failed with ${score}%${failedCritical.length ? ' (a critical line failed)' : ''}`;
    await this.activity.add(user, user.organisationId, CLEANING_CHECK_ENTITY, id, summary, 'STATUS_CHANGE');
    await this.auditLog.record(user, { action: 'cleaning.check.completed', entityType: CLEANING_CHECK_ENTITY, entityId: id, careHomeId: row.careHomeId, metadata: { score, passed } });
    return this.get(user, id);
  }

  /** A second person confirms the check was done properly. */
  async verify(user: RequestUser, id: string, dto: VerifyCheckDto): Promise<CleaningCheckDetail> {
    const row = await this.requireRow(user, id);
    this.access.assertHome(user, 'housekeeping:verify', row.careHomeId);
    if (!row.completedAt) throw new ConflictException('This check has not been completed yet.');
    if (row.verifiedAt) throw new ConflictException('This check has already been verified.');
    if (row.completedById === user.id) throw new ForbiddenException('A different person must verify a check you completed.');
    await this.prisma.cleaningCheck.update({ where: { id }, data: { verifiedAt: new Date(), verifiedById: user.id, updatedBy: CreatorHelper.resolve(user) } });
    await this.activity.add(user, user.organisationId, CLEANING_CHECK_ENTITY, id, dto.comments?.trim() ? `Verified: ${dto.comments.trim()}` : 'Verified', 'STATUS_CHANGE');
    await this.auditLog.record(user, { action: 'cleaning.check.verified', entityType: CLEANING_CHECK_ENTITY, entityId: id, careHomeId: row.careHomeId });
    return this.get(user, id);
  }

  /** Puts right what a failed check found. The action is manual, with the check named as its source. */
  async raiseAction(user: RequestUser, id: string, dto: RaiseCheckActionDto): Promise<{ id: string; reference: string }> {
    const row = await this.requireRow(user, id);
    if (!row.completedAt || row.passed !== false) throw new ConflictException('Actions are raised from checks that failed.');
    const failed = toResults(row.results).filter((item) => item.result === 'FAIL');
    const description = failed.map((item) => `• ${item.label}${item.note ? `: ${item.note}` : ''}`).join('\n');
    const action = await this.actions.create(user, {
      careHomeId: row.careHomeId,
      title: dto.title?.trim() || `Put right: failed cleaning check, ${row.area}`.slice(0, 160),
      description,
      sourceType: 'MANUAL',
      priority: failed.length && toResults(row.results).some((item) => item.critical && item.result === 'FAIL') ? 'HIGH' : 'MEDIUM',
      ownerId: dto.ownerId,
      dueDate: dto.dueDate,
    });
    await this.prisma.correctiveAction.update({ where: { id: action.id }, data: { sourceId: id, sourceReference: `${row.area}`, sourceTitle: 'Cleaning check' } });
    await this.activity.add(user, user.organisationId, CLEANING_CHECK_ENTITY, id, `Corrective action ${action.reference} raised`, 'STATUS_CHANGE');
    return { id: action.id, reference: action.reference };
  }

  async comments(user: RequestUser, id: string) {
    await this.requireRow(user, id);
    return this.activity.list(user.organisationId, CLEANING_CHECK_ENTITY, id);
  }

  async addComment(user: RequestUser, id: string, body: string) {
    await this.requireRow(user, id);
    await this.activity.add(user, user.organisationId, CLEANING_CHECK_ENTITY, id, body);
    return this.activity.list(user.organisationId, CLEANING_CHECK_ENTITY, id);
  }

  // ── helpers ───────────────────────────────────────────────────────────────
  private visibleTo(user: RequestUser) {
    return scopeToOrganisation(user.organisationId, this.access.homeFilter(user, 'housekeeping:view'));
  }

  private async requireRow(user: RequestUser, id: string) {
    const row = await this.prisma.cleaningCheck.findFirst({ where: { ...this.visibleTo(user), id }, include: CHECK_INCLUDE });
    if (!row) throw new NotFoundException('Cleaning check not found.');
    return row;
  }

  private canComplete(user: RequestUser, row: { completedAt: Date | null; careHomeId: string; schedule: { assigneeId: string | null } | null }): boolean {
    if (row.completedAt || !hasPermission(user.access, 'housekeeping:create', row.careHomeId)) return false;
    const assignee = row.schedule?.assigneeId ?? null;
    return !assignee || assignee === user.id || hasPermission(user.access, 'housekeeping:edit', row.careHomeId);
  }

  private stateFilter(state: string, today: Date): Prisma.CleaningCheckWhereInput {
    const known = CLEANING_CHECK_FILTERS as readonly string[];
    enumFilter(state, known, 'status');
    if (state === 'OVERDUE') return { completedAt: null, scheduledFor: { lt: today } };
    if (state === 'SCHEDULED') return { completedAt: null, scheduledFor: { gte: today } };
    if (state === 'COMPLETED') return { completedAt: { not: null }, verifiedAt: null };
    if (state === 'VERIFIED') return { verifiedAt: { not: null } };
    return { completedAt: { not: null }, passed: false };
  }
}
