import { Body, Controller, Get, HttpCode, Param, Patch, Post, Put, Query } from '@nestjs/common';
import type { RequestUser } from '@growthplug-care/shared-types';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { RequirePermission } from '../common/decorators/require-permission.decorator';
import { RotaHomeDto, ShiftRangeDto } from './dto/rota-shift.dto';
import { DecideTimesheetsDto, ListTimesheetsDto, OvertimeCategoryDto, OvertimeDecisionDto, PayrollExportDto, ReopenTimesheetDto, StaffContractDto, SubmitTimesheetDto } from './dto/timesheet.dto';
import { PayrollService } from './payroll.service';
import { TimesheetsService } from './timesheets.service';

@Controller('timesheets')
export class TimesheetsController {
  constructor(
    private readonly timesheets: TimesheetsService,
    private readonly payroll: PayrollService,
  ) {}

  @Get('mine')
  @RequirePermission('rota', 'submit')
  mine(@CurrentUser() user: RequestUser, @Query() query: ListTimesheetsDto) {
    return this.timesheets.mine(user, query);
  }

  @Post(':id/submit')
  @HttpCode(200)
  @RequirePermission('rota', 'submit')
  submit(@CurrentUser() user: RequestUser, @Param('id') id: string, @Body() dto: SubmitTimesheetDto) {
    return this.timesheets.submit(user, id, dto);
  }

  @Get()
  @RequirePermission('timesheet', 'view')
  list(@CurrentUser() user: RequestUser, @Query() query: ListTimesheetsDto) {
    return this.timesheets.list(user, query);
  }

  @Post('generate')
  @HttpCode(200)
  @RequirePermission('timesheet', 'edit')
  generate(@CurrentUser() user: RequestUser, @Body() dto: ShiftRangeDto) {
    return this.timesheets.generate(user, dto);
  }

  /** Approving needs timesheet:approve, which the service checks home by home. */
  @Post('decide')
  @HttpCode(200)
  @RequirePermission('timesheet', 'edit')
  decide(@CurrentUser() user: RequestUser, @Body() dto: DecideTimesheetsDto) {
    return this.timesheets.decide(user, dto);
  }

  @Post(':id/overtime')
  @HttpCode(200)
  @RequirePermission('timesheet', 'approve')
  overtime(@CurrentUser() user: RequestUser, @Param('id') id: string, @Body() dto: OvertimeDecisionDto) {
    return this.timesheets.overtime(user, id, dto);
  }

  @Post(':id/reopen')
  @HttpCode(200)
  @RequirePermission('timesheet', 'approve')
  reopen(@CurrentUser() user: RequestUser, @Param('id') id: string, @Body() dto: ReopenTimesheetDto) {
    return this.timesheets.reopen(user, id, dto);
  }

  @Post('export')
  @HttpCode(200)
  @RequirePermission('timesheet', 'export')
  export(@CurrentUser() user: RequestUser, @Body() dto: PayrollExportDto) {
    return this.payroll.export(user, dto);
  }

  @Get('overtime-categories')
  @RequirePermission('timesheet', 'view')
  categories(@CurrentUser() user: RequestUser, @Query() query: RotaHomeDto) {
    return this.payroll.categories(user, query.careHomeId);
  }

  @Post('homes/:careHomeId/overtime-categories')
  @RequirePermission('timesheet', 'configure')
  addCategory(@CurrentUser() user: RequestUser, @Param('careHomeId') careHomeId: string, @Body() dto: OvertimeCategoryDto) {
    return this.payroll.saveCategory(user, careHomeId, dto);
  }

  @Patch('homes/:careHomeId/overtime-categories/:id')
  @RequirePermission('timesheet', 'configure')
  updateCategory(@CurrentUser() user: RequestUser, @Param('careHomeId') careHomeId: string, @Param('id') id: string, @Body() dto: OvertimeCategoryDto) {
    return this.payroll.saveCategory(user, careHomeId, dto, id);
  }

  @Get('contracts')
  @RequirePermission('timesheet', 'configure')
  contracts(@CurrentUser() user: RequestUser, @Query() query: RotaHomeDto) {
    return this.payroll.contracts(user, query.careHomeId);
  }

  @Put('homes/:careHomeId/contracts/:userId')
  @RequirePermission('timesheet', 'configure')
  saveContract(@CurrentUser() user: RequestUser, @Param('careHomeId') careHomeId: string, @Param('userId') userId: string, @Body() dto: StaffContractDto) {
    return this.payroll.saveContract(user, careHomeId, userId, dto);
  }
}
