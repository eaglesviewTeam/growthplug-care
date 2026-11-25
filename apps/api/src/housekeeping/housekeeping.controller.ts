import { Body, Controller, Get, HttpCode, Param, Patch, Post, Query } from '@nestjs/common';
import type { RequestUser } from '@growthplug-care/shared-types';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { RequirePermission } from '../common/decorators/require-permission.decorator';
import { AddCommentDto } from '../tasks/dto/task.dto';
import { CleaningChecksService } from './cleaning-checks.service';
import { CleaningSchedulesService } from './cleaning-schedules.service';
import {
  AuthorityReportDto,
  CompleteCheckDto,
  CreateIpcAuditDto,
  CreateOutbreakDto,
  CreateScheduleDto,
  CreateSpotCheckDto,
  IpcTrendQueryDto,
  ListChecksDto,
  ListIpcAuditsDto,
  ListOutbreaksDto,
  ListSchedulesDto,
  RaiseCheckActionDto,
  TransitionOutbreakDto,
  UpdateOutbreakDto,
  UpdateScheduleDto,
  VerifyCheckDto,
} from './dto/housekeeping.dto';
import { HousekeepingService } from './housekeeping.service';
import { IpcAuditsService } from './ipc-audits.service';
import { IpcOutbreaksService } from './ipc-outbreaks.service';

/** Static paths (stats, schedules, checks, outbreaks, ipc-audits) come first so they are never read as an id. */
@Controller('housekeeping')
export class HousekeepingController {
  constructor(
    private readonly housekeeping: HousekeepingService,
    private readonly schedules: CleaningSchedulesService,
    private readonly checks: CleaningChecksService,
    private readonly outbreaks: IpcOutbreaksService,
    private readonly audits: IpcAuditsService,
  ) {}

  @Get('stats')
  @RequirePermission('housekeeping', 'view')
  stats(@CurrentUser() user: RequestUser) {
    return this.housekeeping.statsForUser(user);
  }

  // ── schedules ─────────────────────────────────────────────────────────────
  @Get('schedules')
  @RequirePermission('housekeeping', 'view')
  listSchedules(@CurrentUser() user: RequestUser, @Query() query: ListSchedulesDto) {
    return this.schedules.list(user, query);
  }

  @Post('schedules')
  @RequirePermission('housekeeping', 'create')
  createSchedule(@CurrentUser() user: RequestUser, @Body() dto: CreateScheduleDto) {
    return this.schedules.create(user, dto);
  }

  @Patch('schedules/:id')
  @RequirePermission('housekeeping', 'edit')
  updateSchedule(@CurrentUser() user: RequestUser, @Param('id') id: string, @Body() dto: UpdateScheduleDto) {
    return this.schedules.update(user, id, dto);
  }

  // ── checks ────────────────────────────────────────────────────────────────
  @Get('checks')
  @RequirePermission('housekeeping', 'view')
  listChecks(@CurrentUser() user: RequestUser, @Query() query: ListChecksDto) {
    return this.checks.list(user, query);
  }

  @Post('checks')
  @RequirePermission('housekeeping', 'create')
  createSpotCheck(@CurrentUser() user: RequestUser, @Body() dto: CreateSpotCheckDto) {
    return this.checks.createSpotCheck(user, dto);
  }

  @Get('checks/:id')
  @RequirePermission('housekeeping', 'view')
  check(@CurrentUser() user: RequestUser, @Param('id') id: string) {
    return this.checks.get(user, id);
  }

  @Post('checks/:id/complete')
  @HttpCode(200)
  @RequirePermission('housekeeping', 'create')
  completeCheck(@CurrentUser() user: RequestUser, @Param('id') id: string, @Body() dto: CompleteCheckDto) {
    return this.checks.complete(user, id, dto);
  }

  @Post('checks/:id/verify')
  @HttpCode(200)
  @RequirePermission('housekeeping', 'verify')
  verifyCheck(@CurrentUser() user: RequestUser, @Param('id') id: string, @Body() dto: VerifyCheckDto) {
    return this.checks.verify(user, id, dto);
  }

  /** The action itself needs correctiveAction:create, which the actions service checks for the home. */
  @Post('checks/:id/action')
  @RequirePermission('housekeeping', 'view')
  raiseAction(@CurrentUser() user: RequestUser, @Param('id') id: string, @Body() dto: RaiseCheckActionDto) {
    return this.checks.raiseAction(user, id, dto);
  }

  @Get('checks/:id/activity')
  @RequirePermission('housekeeping', 'view')
  checkActivity(@CurrentUser() user: RequestUser, @Param('id') id: string) {
    return this.checks.comments(user, id);
  }

  @Post('checks/:id/activity')
  @RequirePermission('housekeeping', 'view')
  addCheckComment(@CurrentUser() user: RequestUser, @Param('id') id: string, @Body() dto: AddCommentDto) {
    return this.checks.addComment(user, id, dto.body);
  }

  // ── outbreaks ─────────────────────────────────────────────────────────────
  @Get('outbreaks')
  @RequirePermission('housekeeping', 'view')
  listOutbreaks(@CurrentUser() user: RequestUser, @Query() query: ListOutbreaksDto) {
    return this.outbreaks.list(user, query);
  }

  /** Raising a suspected outbreak does not need view access, so any member of the team can sound the alarm. */
  @Post('outbreaks')
  @RequirePermission('housekeeping', 'create')
  createOutbreak(@CurrentUser() user: RequestUser, @Body() dto: CreateOutbreakDto) {
    return this.outbreaks.create(user, dto);
  }

  @Get('outbreaks/:id')
  @RequirePermission('housekeeping', 'view')
  outbreak(@CurrentUser() user: RequestUser, @Param('id') id: string) {
    return this.outbreaks.get(user, id);
  }

  @Patch('outbreaks/:id')
  @RequirePermission('housekeeping', 'edit')
  updateOutbreak(@CurrentUser() user: RequestUser, @Param('id') id: string, @Body() dto: UpdateOutbreakDto) {
    return this.outbreaks.update(user, id, dto);
  }

  /** Closing needs housekeeping:close and everything else housekeeping:edit; the service checks which. */
  @Post('outbreaks/:id/transition')
  @HttpCode(200)
  @RequirePermission('housekeeping', 'edit')
  transitionOutbreak(@CurrentUser() user: RequestUser, @Param('id') id: string, @Body() dto: TransitionOutbreakDto) {
    return this.outbreaks.transition(user, id, dto);
  }

  @Post('outbreaks/:id/authority')
  @HttpCode(200)
  @RequirePermission('housekeeping', 'edit')
  authority(@CurrentUser() user: RequestUser, @Param('id') id: string, @Body() dto: AuthorityReportDto) {
    return this.outbreaks.recordAuthorityReport(user, id, dto);
  }

  @Get('outbreaks/:id/activity')
  @RequirePermission('housekeeping', 'view')
  outbreakActivity(@CurrentUser() user: RequestUser, @Param('id') id: string) {
    return this.outbreaks.comments(user, id);
  }

  @Post('outbreaks/:id/activity')
  @RequirePermission('housekeeping', 'view')
  addOutbreakComment(@CurrentUser() user: RequestUser, @Param('id') id: string, @Body() dto: AddCommentDto) {
    return this.outbreaks.addComment(user, id, dto.body);
  }

  // ── infection control audits ──────────────────────────────────────────────
  @Get('ipc-audits/trends')
  @RequirePermission('housekeeping', 'view')
  trends(@CurrentUser() user: RequestUser, @Query() query: IpcTrendQueryDto) {
    return this.audits.trends(user, query);
  }

  @Get('ipc-audits')
  @RequirePermission('housekeeping', 'view')
  listAudits(@CurrentUser() user: RequestUser, @Query() query: ListIpcAuditsDto) {
    return this.audits.list(user, query);
  }

  @Post('ipc-audits')
  @RequirePermission('housekeeping', 'create')
  createAudit(@CurrentUser() user: RequestUser, @Body() dto: CreateIpcAuditDto) {
    return this.audits.create(user, dto);
  }
}
