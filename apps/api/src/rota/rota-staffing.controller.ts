import { Body, Controller, Delete, Get, HttpCode, Param, Patch, Post, Put, Query } from '@nestjs/common';
import type { RequestUser } from '@growthplug-care/shared-types';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { RequirePermission } from '../common/decorators/require-permission.decorator';
import { AvailabilityDto, CreateAbsenceDto, CreateShiftRequestDto, DecideStaffRequestDto, ListStaffRequestsDto, RotaHomeRangeDto, RotaOverviewQueryDto, RotaSettingsDto, ShiftTemplateDto, StaffingRequirementDto } from './dto/rota-staffing.dto';
import { RotaHomeDto } from './dto/rota-shift.dto';
import { RotaAbsencesService } from './rota-absences.service';
import { RotaFlagsService } from './rota-flags.service';
import { RotaOverviewService } from './rota-overview.service';
import { RotaRequestsService } from './rota-requests.service';
import { RotaSetupService } from './rota-setup.service';

/** Staffing: home setup, gaps and cover, absence, availability and shift requests. */
@Controller('rota')
export class RotaStaffingController {
  constructor(
    private readonly setup: RotaSetupService,
    private readonly flags: RotaFlagsService,
    private readonly absences: RotaAbsencesService,
    private readonly requests: RotaRequestsService,
    private readonly dashboard: RotaOverviewService,
  ) {}

  @Get('overview')
  @RequirePermission('rota', 'view')
  overview(@CurrentUser() user: RequestUser, @Query() query: RotaOverviewQueryDto) {
    return this.dashboard.overview(user, query);
  }

  @Get('settings')
  @RequirePermission('rota', 'view')
  settings(@CurrentUser() user: RequestUser, @Query() query: RotaHomeDto) {
    return this.setup.settings(user, query.careHomeId);
  }

  @Put('settings/:careHomeId')
  @RequirePermission('rota', 'configure')
  saveSettings(@CurrentUser() user: RequestUser, @Param('careHomeId') careHomeId: string, @Body() dto: RotaSettingsDto) {
    return this.setup.saveSettings(user, careHomeId, dto);
  }

  @Get('templates')
  @RequirePermission('rota', 'view')
  templates(@CurrentUser() user: RequestUser, @Query() query: RotaHomeDto) {
    return this.setup.templates(user, query.careHomeId);
  }

  @Post('homes/:careHomeId/templates/standard')
  @HttpCode(200)
  @RequirePermission('rota', 'configure')
  standardTemplates(@CurrentUser() user: RequestUser, @Param('careHomeId') careHomeId: string) {
    return this.setup.addStandardTemplates(user, careHomeId);
  }

  @Post('homes/:careHomeId/templates')
  @RequirePermission('rota', 'configure')
  addTemplate(@CurrentUser() user: RequestUser, @Param('careHomeId') careHomeId: string, @Body() dto: ShiftTemplateDto) {
    return this.setup.saveTemplate(user, careHomeId, dto);
  }

  @Patch('homes/:careHomeId/templates/:id')
  @RequirePermission('rota', 'configure')
  updateTemplate(@CurrentUser() user: RequestUser, @Param('careHomeId') careHomeId: string, @Param('id') id: string, @Body() dto: ShiftTemplateDto) {
    return this.setup.saveTemplate(user, careHomeId, dto, id);
  }

  @Delete('homes/:careHomeId/templates/:id')
  @RequirePermission('rota', 'configure')
  removeTemplate(@CurrentUser() user: RequestUser, @Param('careHomeId') careHomeId: string, @Param('id') id: string) {
    return this.setup.removeTemplate(user, careHomeId, id);
  }

  @Get('requirements')
  @RequirePermission('rota', 'view')
  requirements(@CurrentUser() user: RequestUser, @Query() query: RotaHomeDto) {
    return this.setup.requirements(user, query.careHomeId);
  }

  @Post('homes/:careHomeId/requirements')
  @RequirePermission('rota', 'configure')
  addRequirement(@CurrentUser() user: RequestUser, @Param('careHomeId') careHomeId: string, @Body() dto: StaffingRequirementDto) {
    return this.setup.saveRequirement(user, careHomeId, dto);
  }

  @Patch('homes/:careHomeId/requirements/:id')
  @RequirePermission('rota', 'configure')
  updateRequirement(@CurrentUser() user: RequestUser, @Param('careHomeId') careHomeId: string, @Param('id') id: string, @Body() dto: StaffingRequirementDto) {
    return this.setup.saveRequirement(user, careHomeId, dto, id);
  }

  @Delete('homes/:careHomeId/requirements/:id')
  @RequirePermission('rota', 'configure')
  removeRequirement(@CurrentUser() user: RequestUser, @Param('careHomeId') careHomeId: string, @Param('id') id: string) {
    return this.setup.removeRequirement(user, careHomeId, id);
  }

  @Get('flags')
  @RequirePermission('rota', 'view')
  rotaFlags(@CurrentUser() user: RequestUser, @Query() query: RotaHomeRangeDto) {
    return this.flags.flags(user, query);
  }

  @Get('shifts/:id/cover')
  @RequirePermission('rota', 'edit')
  cover(@CurrentUser() user: RequestUser, @Param('id') id: string) {
    return this.flags.cover(user, id);
  }

  @Get('absences')
  @RequirePermission('rota', 'view')
  listAbsences(@CurrentUser() user: RequestUser, @Query() query: ListStaffRequestsDto) {
    return this.absences.list(user, query);
  }

  @Get('my-absences')
  @RequirePermission('rota', 'submit')
  myAbsences(@CurrentUser() user: RequestUser, @Query() query: ListStaffRequestsDto) {
    return this.absences.mine(user, query);
  }

  /** Staff report their own; the service asks for rota:approve to record someone else's. */
  @Post('absences')
  @RequirePermission('rota', 'submit')
  addAbsence(@CurrentUser() user: RequestUser, @Body() dto: CreateAbsenceDto) {
    return this.absences.create(user, dto);
  }

  @Post('absences/:id/decide')
  @HttpCode(200)
  @RequirePermission('rota', 'approve')
  decideAbsence(@CurrentUser() user: RequestUser, @Param('id') id: string, @Body() dto: DecideStaffRequestDto) {
    return this.absences.decide(user, id, dto);
  }

  @Post('absences/:id/cancel')
  @HttpCode(200)
  @RequirePermission('rota', 'submit')
  cancelAbsence(@CurrentUser() user: RequestUser, @Param('id') id: string) {
    return this.absences.cancel(user, id);
  }

  @Get('availability')
  @RequirePermission('rota', 'view')
  availability(@CurrentUser() user: RequestUser, @Query() query: RotaHomeRangeDto) {
    return this.requests.availability(user, query, false);
  }

  @Get('my-availability')
  @RequirePermission('rota', 'submit')
  myAvailability(@CurrentUser() user: RequestUser, @Query() query: RotaHomeRangeDto) {
    return this.requests.availability(user, query, true);
  }

  @Put('availability')
  @RequirePermission('rota', 'submit')
  setAvailability(@CurrentUser() user: RequestUser, @Body() dto: AvailabilityDto) {
    return this.requests.setAvailability(user, dto);
  }

  @Get('colleagues')
  @RequirePermission('rota', 'submit')
  colleagues(@CurrentUser() user: RequestUser, @Query() query: RotaHomeDto) {
    return this.requests.colleagues(user, query.careHomeId);
  }

  @Get('open-shifts')
  @RequirePermission('rota', 'submit')
  openShifts(@CurrentUser() user: RequestUser) {
    return this.requests.openShifts(user);
  }

  @Post('shifts/:id/requests')
  @RequirePermission('rota', 'submit')
  ask(@CurrentUser() user: RequestUser, @Param('id') id: string, @Body() dto: CreateShiftRequestDto) {
    return this.requests.create(user, id, dto);
  }

  @Get('requests')
  @RequirePermission('rota', 'view')
  listRequests(@CurrentUser() user: RequestUser, @Query() query: ListStaffRequestsDto) {
    return this.requests.list(user, query);
  }

  @Get('my-requests')
  @RequirePermission('rota', 'submit')
  myRequests(@CurrentUser() user: RequestUser, @Query() query: ListStaffRequestsDto) {
    return this.requests.mine(user, query);
  }

  @Post('requests/:id/decide')
  @HttpCode(200)
  @RequirePermission('rota', 'approve')
  decideRequest(@CurrentUser() user: RequestUser, @Param('id') id: string, @Body() dto: DecideStaffRequestDto) {
    return this.requests.decide(user, id, dto);
  }
}
