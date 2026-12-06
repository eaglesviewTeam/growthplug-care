import { Body, Controller, Get, HttpCode, Param, Post, Query } from '@nestjs/common';
import type { RequestUser } from '@growthplug-care/shared-types';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { RequirePermission } from '../common/decorators/require-permission.decorator';
import { AttendanceClockService } from './attendance-clock.service';
import { AttendanceManageService } from './attendance-manage.service';
import { AttendanceCorrectionDto, ClockDto, ListAttendanceDto, ManagerAttendanceDto } from './dto/attendance.dto';
import { DecideStaffRequestDto, ListStaffRequestsDto } from './dto/rota-staffing.dto';

@Controller('attendance')
export class AttendanceController {
  constructor(
    private readonly clock: AttendanceClockService,
    private readonly manage: AttendanceManageService,
  ) {}

  @Get('me')
  @RequirePermission('rota', 'submit')
  state(@CurrentUser() user: RequestUser) {
    return this.clock.state(user);
  }

  @Post('shifts/:id/clock-in')
  @HttpCode(200)
  @RequirePermission('rota', 'submit')
  clockIn(@CurrentUser() user: RequestUser, @Param('id') id: string, @Body() dto: ClockDto) {
    return this.clock.clockIn(user, id, dto);
  }

  @Post('shifts/:id/clock-out')
  @HttpCode(200)
  @RequirePermission('rota', 'submit')
  clockOut(@CurrentUser() user: RequestUser, @Param('id') id: string, @Body() dto: ClockDto) {
    return this.clock.clockOut(user, id, dto);
  }

  @Post('shifts/:id/break/start')
  @HttpCode(200)
  @RequirePermission('rota', 'submit')
  startBreak(@CurrentUser() user: RequestUser, @Param('id') id: string) {
    return this.clock.startBreak(user, id);
  }

  @Post('shifts/:id/break/end')
  @HttpCode(200)
  @RequirePermission('rota', 'submit')
  endBreak(@CurrentUser() user: RequestUser, @Param('id') id: string) {
    return this.clock.endBreak(user, id);
  }

  /** People correct their own times; the service asks for timesheet:edit to correct someone else's. */
  @Post('shifts/:id/corrections')
  @RequirePermission('rota', 'submit')
  correct(@CurrentUser() user: RequestUser, @Param('id') id: string, @Body() dto: AttendanceCorrectionDto) {
    return this.manage.requestCorrection(user, id, dto);
  }

  @Post('shifts/:id/manual-entry')
  @RequirePermission('timesheet', 'edit')
  manualEntry(@CurrentUser() user: RequestUser, @Param('id') id: string, @Body() dto: AttendanceCorrectionDto) {
    return this.manage.requestCorrection(user, id, dto);
  }

  @Get('register')
  @RequirePermission('timesheet', 'view')
  register(@CurrentUser() user: RequestUser, @Query() query: ListAttendanceDto) {
    return this.manage.register(user, query);
  }

  @Post('shifts/:id/assist')
  @HttpCode(200)
  @RequirePermission('timesheet', 'edit')
  assist(@CurrentUser() user: RequestUser, @Param('id') id: string, @Body() dto: ManagerAttendanceDto) {
    return this.manage.assist(user, id, dto);
  }

  @Post('shifts/:id/check')
  @HttpCode(200)
  @RequirePermission('timesheet', 'edit')
  check(@CurrentUser() user: RequestUser, @Param('id') id: string) {
    return this.manage.check(user, id);
  }

  @Get('corrections')
  @RequirePermission('timesheet', 'view')
  corrections(@CurrentUser() user: RequestUser, @Query() query: ListStaffRequestsDto) {
    return this.manage.corrections(user, query);
  }

  @Post('corrections/:id/decide')
  @HttpCode(200)
  @RequirePermission('timesheet', 'approve')
  decide(@CurrentUser() user: RequestUser, @Param('id') id: string, @Body() dto: DecideStaffRequestDto) {
    return this.manage.decideCorrection(user, id, dto);
  }
}
