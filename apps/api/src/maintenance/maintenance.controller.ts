import { Body, Controller, Delete, Get, HttpCode, Param, Patch, Post, Query } from '@nestjs/common';
import type { RequestUser } from '@growthplug-care/shared-types';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { RequirePermission } from '../common/decorators/require-permission.decorator';
import { AddCommentDto } from '../tasks/dto/task.dto';
import { CreateScheduleDto, ListSchedulesDto, UpdateScheduleDto } from './dto/schedule.dto';
import {
  AssignWorkOrderDto,
  CompleteWorkOrderDto,
  CreateWorkOrderDto,
  FollowUpDto,
  ListWorkOrdersDto,
  ReasonDto,
  UpdateWorkOrderDto,
  VerifyWorkOrderDto,
} from './dto/work-order.dto';
import { MaintenanceSchedulesService } from './maintenance-schedules.service';
import { MaintenanceService } from './maintenance.service';
import { WorkOrderWorkflowService } from './work-order-workflow.service';

// Fixed paths (stats, my-reports, schedules) are declared before the work-order routes.
@Controller('maintenance')
export class MaintenanceController {
  constructor(
    private readonly maintenance: MaintenanceService,
    private readonly schedules: MaintenanceSchedulesService,
    private readonly workflow: WorkOrderWorkflowService,
  ) {}

  @Get('stats')
  @RequirePermission('maintenance', 'view')
  stats(@CurrentUser() user: RequestUser) {
    return this.maintenance.stats(user, user.access.allHomeIds.length ? user.access.allHomeIds : Object.keys(user.access.homes));
  }

  /** Reporting a fault needs only the create permission, so frontline staff can follow their own reports without reading every job. */
  @Get('my-reports')
  @RequirePermission('maintenance', 'create')
  myReports(@CurrentUser() user: RequestUser) {
    return this.maintenance.myReports(user);
  }

  // ── planned maintenance schedules ────────────────────────────────────────
  @Get('schedules')
  @RequirePermission('maintenance', 'view')
  listSchedules(@CurrentUser() user: RequestUser, @Query() query: ListSchedulesDto) {
    return this.schedules.list(user, query);
  }

  @Post('schedules')
  @RequirePermission('maintenance', 'edit')
  createSchedule(@CurrentUser() user: RequestUser, @Body() dto: CreateScheduleDto) {
    return this.schedules.create(user, dto);
  }

  @Patch('schedules/:id')
  @RequirePermission('maintenance', 'edit')
  updateSchedule(@CurrentUser() user: RequestUser, @Param('id') id: string, @Body() dto: UpdateScheduleDto) {
    return this.schedules.update(user, id, dto);
  }

  @Delete('schedules/:id')
  @HttpCode(204)
  @RequirePermission('maintenance', 'edit')
  async deactivateSchedule(@CurrentUser() user: RequestUser, @Param('id') id: string) {
    await this.schedules.deactivate(user, id);
  }

  // ── work orders ───────────────────────────────────────────────────────────
  @Get('work-orders')
  @RequirePermission('maintenance', 'view')
  list(@CurrentUser() user: RequestUser, @Query() query: ListWorkOrdersDto) {
    return this.maintenance.list(user, query);
  }

  /** Reporting does not need view access; the person gets a reference back. */
  @Post('work-orders')
  @RequirePermission('maintenance', 'create')
  create(@CurrentUser() user: RequestUser, @Body() dto: CreateWorkOrderDto) {
    return this.maintenance.create(user, dto);
  }

  @Get('work-orders/:id')
  @RequirePermission('maintenance', 'view')
  get(@CurrentUser() user: RequestUser, @Param('id') id: string) {
    return this.maintenance.get(user, id);
  }

  @Patch('work-orders/:id')
  @RequirePermission('maintenance', 'edit')
  update(@CurrentUser() user: RequestUser, @Param('id') id: string, @Body() dto: UpdateWorkOrderDto) {
    return this.maintenance.update(user, id, dto);
  }

  @Post('work-orders/:id/assign')
  @HttpCode(200)
  @RequirePermission('maintenance', 'assign')
  assign(@CurrentUser() user: RequestUser, @Param('id') id: string, @Body() dto: AssignWorkOrderDto) {
    return this.workflow.assign(user, id, dto);
  }

  @Post('work-orders/:id/start')
  @HttpCode(200)
  @RequirePermission('maintenance', 'edit')
  start(@CurrentUser() user: RequestUser, @Param('id') id: string) {
    return this.workflow.start(user, id);
  }

  @Post('work-orders/:id/hold')
  @HttpCode(200)
  @RequirePermission('maintenance', 'edit')
  hold(@CurrentUser() user: RequestUser, @Param('id') id: string, @Body() dto: ReasonDto) {
    return this.workflow.hold(user, id, dto);
  }

  @Post('work-orders/:id/complete')
  @HttpCode(200)
  @RequirePermission('maintenance', 'edit')
  complete(@CurrentUser() user: RequestUser, @Param('id') id: string, @Body() dto: CompleteWorkOrderDto) {
    return this.workflow.complete(user, id, dto);
  }

  @Post('work-orders/:id/verify')
  @HttpCode(200)
  @RequirePermission('maintenance', 'verify')
  verify(@CurrentUser() user: RequestUser, @Param('id') id: string, @Body() dto: VerifyWorkOrderDto) {
    return this.workflow.verify(user, id, dto);
  }

  @Post('work-orders/:id/reopen')
  @HttpCode(200)
  @RequirePermission('maintenance', 'verify')
  reopen(@CurrentUser() user: RequestUser, @Param('id') id: string, @Body() dto: ReasonDto) {
    return this.workflow.reopen(user, id, dto);
  }

  @Post('work-orders/:id/cancel')
  @HttpCode(200)
  @RequirePermission('maintenance', 'edit')
  cancel(@CurrentUser() user: RequestUser, @Param('id') id: string, @Body() dto: ReasonDto) {
    return this.workflow.cancel(user, id, dto);
  }

  @Post('work-orders/:id/follow-ups')
  @RequirePermission('maintenance', 'edit')
  followUp(@CurrentUser() user: RequestUser, @Param('id') id: string, @Body() dto: FollowUpDto) {
    return this.workflow.followUp(user, id, dto);
  }

  @Get('work-orders/:id/activity')
  @RequirePermission('maintenance', 'view')
  comments(@CurrentUser() user: RequestUser, @Param('id') id: string) {
    return this.maintenance.comments(user, id);
  }

  @Post('work-orders/:id/activity')
  @RequirePermission('maintenance', 'view')
  addComment(@CurrentUser() user: RequestUser, @Param('id') id: string, @Body() dto: AddCommentDto) {
    return this.maintenance.addComment(user, id, dto.body);
  }
}
