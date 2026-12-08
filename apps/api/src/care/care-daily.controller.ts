import { Body, Controller, Delete, Get, HttpCode, Param, Patch, Post, Query } from '@nestjs/common';
import type { RequestUser } from '@growthplug-care/shared-types';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { RequirePermission } from '../common/decorators/require-permission.decorator';
import { CareAssignmentsService } from './care-assignments.service';
import { CareDailyService } from './care-daily.service';
import { CareActivityDto, CareDayDto, CareHomeQueryDto, CreateAssignmentsDto, ListAssignmentsDto, ListDailyLogDto, LogCareActivityDto } from './dto/care-daily.dto';

/** Carer assignments, the activities care plans prescribe and the daily record. */
@Controller('care')
export class CareDailyController {
  constructor(
    private readonly daily: CareDailyService,
    private readonly assignments: CareAssignmentsService,
  ) {}

  @Get('my-day')
  @RequirePermission('clinical', 'create')
  myDay(@CurrentUser() user: RequestUser, @Query() query: CareDayDto) {
    return this.daily.myDay(user, query.date);
  }

  @Get('daily-log')
  @RequirePermission('clinical', 'view')
  dailyLog(@CurrentUser() user: RequestUser, @Query() query: ListDailyLogDto) {
    return this.daily.dailyLog(user, query);
  }

  @Post('activities/:id/log')
  @HttpCode(200)
  @RequirePermission('clinical', 'create')
  log(@CurrentUser() user: RequestUser, @Param('id') id: string, @Body() dto: LogCareActivityDto) {
    return this.daily.log(user, id, dto);
  }

  @Get('plans/:planId/activities')
  @RequirePermission('clinical', 'view')
  planActivities(@CurrentUser() user: RequestUser, @Param('planId') planId: string) {
    return this.daily.planActivities(user, planId);
  }

  @Post('plans/:planId/activities')
  @RequirePermission('clinical', 'edit')
  addActivity(@CurrentUser() user: RequestUser, @Param('planId') planId: string, @Body() dto: CareActivityDto) {
    return this.daily.saveActivity(user, planId, dto);
  }

  @Patch('plans/:planId/activities/:id')
  @RequirePermission('clinical', 'edit')
  updateActivity(@CurrentUser() user: RequestUser, @Param('planId') planId: string, @Param('id') id: string, @Body() dto: CareActivityDto) {
    return this.daily.saveActivity(user, planId, dto, id);
  }

  @Delete('plans/:planId/activities/:id')
  @RequirePermission('clinical', 'edit')
  removeActivity(@CurrentUser() user: RequestUser, @Param('planId') planId: string, @Param('id') id: string) {
    return this.daily.removeActivity(user, planId, id);
  }

  @Get('assignments')
  @RequirePermission('clinical', 'assign')
  list(@CurrentUser() user: RequestUser, @Query() query: ListAssignmentsDto) {
    return this.assignments.list(user, query);
  }

  @Get('carers')
  @RequirePermission('clinical', 'assign')
  carers(@CurrentUser() user: RequestUser, @Query() query: CareHomeQueryDto) {
    return this.assignments.carers(user, query.careHomeId);
  }

  @Post('assignments')
  @RequirePermission('clinical', 'assign')
  assign(@CurrentUser() user: RequestUser, @Body() dto: CreateAssignmentsDto) {
    return this.assignments.create(user, dto);
  }

  @Post('assignments/:id/end')
  @HttpCode(200)
  @RequirePermission('clinical', 'assign')
  end(@CurrentUser() user: RequestUser, @Param('id') id: string) {
    return this.assignments.end(user, id);
  }
}
