import { Body, Controller, Delete, Get, HttpCode, Param, Patch, Post, Put, Query } from '@nestjs/common';
import type { RequestUser } from '@growthplug-care/shared-types';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { RequirePermission } from '../common/decorators/require-permission.decorator';
import { AddCommentDto } from '../tasks/dto/task.dto';
import { ContinuityChecksService } from './continuity-checks.service';
import { ContinuityPlansService } from './continuity-plans.service';
import { ContinuityService } from './continuity.service';
import {
  ApprovePlanDto,
  ArchivePlanDto,
  CreateCheckDto,
  CreatePlanDto,
  EmergencyQueryDto,
  ExercisePlanDto,
  ListChecksDto,
  MissedDrillsDto,
  ListPlansDto,
  OverviewQueryDto,
  RecordCheckDto,
  SaveContactsDto,
  UpdateCheckDto,
  UpdatePlanDto,
} from './dto/continuity.dto';

@Controller('continuity')
export class ContinuityController {
  constructor(
    private readonly continuity: ContinuityService,
    private readonly plans: ContinuityPlansService,
    private readonly checks: ContinuityChecksService,
  ) {}

  @Get('overview')
  @RequirePermission('continuity', 'view')
  overview(@CurrentUser() user: RequestUser, @Query() query: OverviewQueryDto) {
    return this.continuity.overview(user, query.careHomeId);
  }

  /** The one-page view for an emergency: anyone who can view continuity for the home can open it. */
  @Get('emergency')
  @RequirePermission('continuity', 'view')
  emergency(@CurrentUser() user: RequestUser, @Query() query: EmergencyQueryDto) {
    return this.continuity.emergency(user, query.careHomeId);
  }

  // Plans
  @Get('plans')
  @RequirePermission('continuity', 'view')
  listPlans(@CurrentUser() user: RequestUser, @Query() query: ListPlansDto) {
    return this.plans.list(user, query);
  }

  @Post('plans')
  @RequirePermission('continuity', 'create')
  createPlan(@CurrentUser() user: RequestUser, @Body() dto: CreatePlanDto) {
    return this.plans.create(user, dto);
  }

  @Get('plans/:id')
  @RequirePermission('continuity', 'view')
  plan(@CurrentUser() user: RequestUser, @Param('id') id: string) {
    return this.plans.get(user, id);
  }

  @Patch('plans/:id')
  @RequirePermission('continuity', 'edit')
  updatePlan(@CurrentUser() user: RequestUser, @Param('id') id: string, @Body() dto: UpdatePlanDto) {
    return this.plans.update(user, id, dto);
  }

  @Put('plans/:id/contacts')
  @RequirePermission('continuity', 'edit')
  saveContacts(@CurrentUser() user: RequestUser, @Param('id') id: string, @Body() dto: SaveContactsDto) {
    return this.plans.saveContacts(user, id, dto);
  }

  @Post('plans/:id/approve')
  @HttpCode(200)
  @RequirePermission('continuity', 'approve')
  approve(@CurrentUser() user: RequestUser, @Param('id') id: string, @Body() dto: ApprovePlanDto) {
    return this.plans.approve(user, id, dto);
  }

  @Post('plans/:id/new-version')
  @RequirePermission('continuity', 'edit')
  newVersion(@CurrentUser() user: RequestUser, @Param('id') id: string) {
    return this.plans.newVersion(user, id);
  }

  @Post('plans/:id/archive')
  @HttpCode(200)
  @RequirePermission('continuity', 'approve')
  archive(@CurrentUser() user: RequestUser, @Param('id') id: string, @Body() dto: ArchivePlanDto) {
    return this.plans.archive(user, id, dto);
  }

  @Post('plans/:id/exercise')
  @HttpCode(200)
  @RequirePermission('continuity', 'edit')
  exercise(@CurrentUser() user: RequestUser, @Param('id') id: string, @Body() dto: ExercisePlanDto) {
    return this.plans.exercise(user, id, dto);
  }

  @Get('plans/:id/activity')
  @RequirePermission('continuity', 'view')
  comments(@CurrentUser() user: RequestUser, @Param('id') id: string) {
    return this.plans.comments(user, id);
  }

  @Post('plans/:id/activity')
  @RequirePermission('continuity', 'view')
  addComment(@CurrentUser() user: RequestUser, @Param('id') id: string, @Body() dto: AddCommentDto) {
    return this.plans.addComment(user, id, dto.body);
  }

  // Preparedness checks
  @Get('checks')
  @RequirePermission('continuity', 'view')
  listChecks(@CurrentUser() user: RequestUser, @Query() query: ListChecksDto) {
    return this.checks.list(user, query);
  }

  @Post('checks')
  @RequirePermission('continuity', 'create')
  createCheck(@CurrentUser() user: RequestUser, @Body() dto: CreateCheckDto) {
    return this.checks.create(user, dto);
  }

  /** Staff who missed the latest recorded session of each drill. It must stay above the ':id' route. */
  @Get('checks/missed-last-drill')
  @RequirePermission('continuity', 'view')
  missedLastDrill(@CurrentUser() user: RequestUser, @Query() query: MissedDrillsDto) {
    return this.checks.missedLastDrill(user, query.careHomeId);
  }

  @Get('checks/:id')
  @RequirePermission('continuity', 'view')
  check(@CurrentUser() user: RequestUser, @Param('id') id: string) {
    return this.checks.get(user, id);
  }

  @Patch('checks/:id')
  @RequirePermission('continuity', 'edit')
  updateCheck(@CurrentUser() user: RequestUser, @Param('id') id: string, @Body() dto: UpdateCheckDto) {
    return this.checks.update(user, id, dto);
  }

  @Delete('checks/:id')
  @HttpCode(204)
  @RequirePermission('continuity', 'edit')
  async removeCheck(@CurrentUser() user: RequestUser, @Param('id') id: string) {
    await this.checks.deactivate(user, id);
  }

  /** The staff of the check's home, so a drill can say who took part. */
  @Get('checks/:id/people')
  @RequirePermission('continuity', 'edit')
  people(@CurrentUser() user: RequestUser, @Param('id') id: string) {
    return this.checks.people(user, id);
  }

  @Post('checks/:id/records')
  @HttpCode(200)
  @RequirePermission('continuity', 'edit')
  record(@CurrentUser() user: RequestUser, @Param('id') id: string, @Body() dto: RecordCheckDto) {
    return this.checks.record(user, id, dto);
  }
}
