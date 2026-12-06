import { BadRequestException, ConflictException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService, type Timesheet } from '@growthplug-care/db';
import { TIMESHEET_STATUSES, formatMinutes, type Paginated, type RequestUser, type TimesheetDecisionResult, type TimesheetView } from '@growthplug-care/shared-types';
import { AccessService } from '../access/access.service';
import { AuditService } from '../audit/audit.service';
import { Pagination } from '../common/dto/pagination.dto';
import { enumFilter, scopeToOrganisation } from '../common/helpers/organisation-scope.helper';
import { DecideTimesheetsDto, ListTimesheetsDto, OvertimeDecisionDto, ReopenTimesheetDto, SubmitTimesheetDto } from './dto/timesheet.dto';
import { RotaHomeDto } from './dto/rota-shift.dto';
import { timesheetFigures } from './helpers/timesheet.helper';
import { RotaHomeService } from './rota-home.service';
import { TimesheetSyncService } from './timesheet-sync.service';
import { TimesheetViewService } from './timesheet-view.service';

const ENTITY = 'Timesheet';
/** How far back a person's own list looks for shifts that need a sheet. */
const OWN_SYNC_DAYS = 62;

/** Employee review → submission → manager verification → approval. Nobody approves their own. */
@Injectable()
export class TimesheetsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly access: AccessService,
    private readonly auditLog: AuditService,
    private readonly homes: RotaHomeService,
    private readonly sync: TimesheetSyncService,
    private readonly views: TimesheetViewService,
  ) {}

  async mine(user: RequestUser, query: ListTimesheetsDto): Promise<Paginated<TimesheetView>> {
    await this.sync.syncShifts({ organisationId: user.organisationId as string, userId: user.id, startAt: { gte: new Date(Date.now() - OWN_SYNC_DAYS * 86_400_000) } });
    return this.page(user, query, { userId: user.id });
  }

  list(user: RequestUser, query: ListTimesheetsDto) {
    return this.page(user, query, { ...this.access.homeFilter(user, 'timesheet:view'), ...(query.userId ? { userId: query.userId } : {}) });
  }

  /** Brings a home's sheets up to date with the schedule and attendance. */
  async generate(user: RequestUser, dto: RotaHomeDto & { from: string; to: string }): Promise<{ updated: number }> {
    await this.homes.require(user, 'timesheet:edit', dto.careHomeId);
    const updated = await this.sync.syncShifts({ organisationId: user.organisationId as string, careHomeId: dto.careHomeId, shiftDate: { gte: new Date(dto.from), lte: new Date(dto.to) } });
    return { updated };
  }

  async submit(user: RequestUser, id: string, dto: SubmitTimesheetDto): Promise<TimesheetView> {
    const row = await this.require(user, id, { userId: user.id });
    if (row.status !== 'OPEN' && row.status !== 'REJECTED') throw new ConflictException('This timesheet has already been submitted.');
    const shift = await this.prisma.rotaShift.findUniqueOrThrow({ where: { id: row.shiftId } });
    await this.sync.sync(shift);
    const fresh = await this.require(user, id, { userId: user.id });
    const needsCheck = (await this.prisma.attendanceRecord.count({ where: { shiftId: fresh.shiftId, needsCheck: true } })) > 0;
    const problem = this.views.problem(fresh, needsCheck);
    if (problem) throw new ConflictException(problem);
    const settings = await this.homes.settings(fresh.careHomeId);
    const variance = fresh.actualMinutes - fresh.scheduledMinutes;
    const note = dto.note?.trim() || null;
    if (!fresh.isAbsent && Math.abs(variance) > settings.overtimeThreshold && !note) throw new BadRequestException(`Explain the difference of ${formatMinutes(Math.abs(variance))} from your planned hours.`);
    const updated = await this.prisma.timesheet.update({ where: { id }, data: { status: 'SUBMITTED', submittedAt: new Date(), employeeNote: note, verifiedById: null, verifiedAt: null } });
    await this.audit(user, updated, 'timesheet.submitted');
    return this.views.one(updated);
  }

  /** Verifies, approves or sends back several sheets at once, saying which were left alone and why. */
  async decide(user: RequestUser, dto: DecideTimesheetsDto): Promise<TimesheetDecisionResult> {
    if (dto.action === 'REJECT' && !dto.comment?.trim()) throw new BadRequestException('Say why you are sending it back.');
    const key = dto.action === 'APPROVE' ? 'timesheet:approve' as const : 'timesheet:edit' as const;
    const rows = await this.prisma.timesheet.findMany({ where: { ...scopeToOrganisation(user.organisationId as string, {}), id: { in: dto.ids }, ...this.access.homeFilter(user, key) } });
    if (!rows.length) throw new NotFoundException('Timesheet not found.');
    const names = new Map((await this.views.many(rows)).map((view) => [view.id, `${view.userName} ${view.workDate}`]));
    const skipped: string[] = [];
    let done = 0;
    for (const row of rows) {
      const reason = this.refusal(user, row, dto.action);
      if (reason) {
        skipped.push(`${names.get(row.id)}: ${reason}`);
        continue;
      }
      const comment = dto.comment?.trim() || null;
      const data = dto.action === 'VERIFY' ? { status: 'VERIFIED' as const, verifiedById: user.id, verifiedAt: new Date() }
        : dto.action === 'APPROVE' ? { status: 'APPROVED' as const, approvedById: user.id, approvedAt: new Date() }
        : { status: 'REJECTED' as const };
      // The status in the condition stops two managers acting on the same sheet.
      const { count } = await this.prisma.timesheet.updateMany({ where: { id: row.id, status: row.status }, data: { ...data, ...(comment ? { managerComment: comment } : {}) } });
      if (!count) {
        skipped.push(`${names.get(row.id)}: it changed while you were deciding.`);
        continue;
      }
      done++;
      await this.audit(user, row, `timesheet.${dto.action.toLowerCase()}`);
      if (dto.action === 'REJECT') await this.homes.tell(row.organisationId, [row.userId], 'A timesheet was sent back', row.workDate.toISOString().slice(0, 10), '/rota/my-timesheets/');
    }
    if (!done) throw new ConflictException(skipped.slice(0, 5).join(' '));
    return { done, skipped };
  }

  async overtime(user: RequestUser, id: string, dto: OvertimeDecisionDto): Promise<TimesheetView> {
    const row = await this.require(user, id, this.access.homeFilter(user, 'timesheet:approve'));
    if (row.userId === user.id) throw new ForbiddenException('Someone else must decide your own overtime.');
    if (row.status === 'APPROVED') throw new ConflictException('This timesheet is approved and locked.');
    if (!row.extraMinutes) throw new ConflictException('There is no extra time to decide.');
    const minutes = dto.decision === 'APPROVE' ? Math.min(dto.minutes ?? row.extraMinutes, row.extraMinutes) : 0;
    if (dto.categoryId && !(await this.prisma.overtimeCategory.count({ where: { id: dto.categoryId, careHomeId: row.careHomeId, isActive: true } }))) throw new BadRequestException('Choose one of this home\'s overtime categories.');
    const settings = await this.homes.settings(row.careHomeId);
    const { payableMinutes } = timesheetFigures({ scheduledMinutes: row.scheduledMinutes, actualMinutes: row.actualMinutes, overtimeThreshold: settings.overtimeThreshold, approvedOvertimeMinutes: minutes });
    const updated = await this.prisma.timesheet.update({ where: { id }, data: { overtimeStatus: dto.decision === 'APPROVE' ? 'APPROVED' : 'REJECTED', approvedOvertimeMinutes: minutes, overtimeCategoryId: dto.decision === 'APPROVE' ? dto.categoryId ?? null : null, payableMinutes } });
    await this.audit(user, updated, 'timesheet.overtime.decided', { decision: dto.decision, minutes });
    return this.views.one(updated);
  }

  /** The only way to change an approved sheet, with a reason that stays on the audit trail. */
  async reopen(user: RequestUser, id: string, dto: ReopenTimesheetDto): Promise<TimesheetView> {
    const row = await this.require(user, id, this.access.homeFilter(user, 'timesheet:approve'));
    if (row.userId === user.id) throw new ForbiddenException('Someone else must reopen your own timesheet.');
    if (row.status !== 'APPROVED') throw new ConflictException('Only an approved timesheet can be reopened.');
    const updated = await this.prisma.timesheet.update({ where: { id }, data: { status: 'OPEN', approvedById: null, approvedAt: null, verifiedById: null, verifiedAt: null, managerComment: `Reopened: ${dto.reason.trim()}` } });
    await this.audit(user, updated, 'timesheet.reopened', { wasExported: !!row.exportedAt, approvedPayableMinutes: row.payableMinutes });
    await this.homes.tell(row.organisationId, [row.userId], 'A timesheet was reopened', row.workDate.toISOString().slice(0, 10), '/rota/my-timesheets/');
    return this.views.one(updated);
  }

  private refusal(user: RequestUser, row: Timesheet, action: DecideTimesheetsDto['action']): string | null {
    if (row.userId === user.id) return 'you cannot decide your own.';
    if (action === 'VERIFY') return row.status === 'SUBMITTED' ? null : 'only submitted sheets can be verified.';
    if (action === 'REJECT') return row.status === 'SUBMITTED' || row.status === 'VERIFIED' ? null : 'it is not waiting for a manager.';
    if (row.status !== 'VERIFIED') return 'verify it first.';
    return row.overtimeStatus === 'PENDING' ? 'decide the overtime first.' : null;
  }

  private async require(user: RequestUser, id: string, narrow: object): Promise<Timesheet> {
    const row = await this.prisma.timesheet.findFirst({ where: { ...scopeToOrganisation(user.organisationId as string, { id }), ...narrow } });
    if (!row) throw new NotFoundException('Timesheet not found.');
    return row;
  }

  private async page(user: RequestUser, query: ListTimesheetsDto, narrow: object): Promise<Paginated<TimesheetView>> {
    const where = {
      ...scopeToOrganisation(user.organisationId as string, {}),
      ...enumFilter(query.status, TIMESHEET_STATUSES, 'status'),
      ...(query.careHomeId ? { careHomeId: query.careHomeId } : {}),
      ...(query.from || query.to ? { workDate: { ...(query.from ? { gte: new Date(query.from) } : {}), ...(query.to ? { lte: new Date(query.to) } : {}) } } : {}),
      AND: [narrow],
    };
    const [rows, total] = await Promise.all([
      this.prisma.timesheet.findMany({ where: where as never, orderBy: [{ workDate: 'desc' }, { userId: 'asc' }], skip: query.skip, take: query.limit }),
      this.prisma.timesheet.count({ where: where as never }),
    ]);
    return Pagination.of(await this.views.many(rows), total, query) as unknown as Paginated<TimesheetView>;
  }

  private audit(user: RequestUser, row: Timesheet, action: string, metadata?: Record<string, string | number | boolean>) {
    return this.auditLog.record(user, { action, entityType: ENTITY, entityId: row.id, careHomeId: row.careHomeId, ...(metadata ? { metadata } : {}) });
  }
}
