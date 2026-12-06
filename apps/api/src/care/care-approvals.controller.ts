import { Body, Controller, Get, HttpCode, Param, Post, Put, Query } from '@nestjs/common';
import type { RequestUser } from '@growthplug-care/shared-types';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { RequirePermission } from '../common/decorators/require-permission.decorator';
import { CareApprovalsService } from './care-approvals.service';
import { CareSettingsDto, CreateChangeRequestDto, DecideChangeRequestDto, ListCareApprovalsDto } from './dto/care-approval.dto';

@Controller('care')
export class CareApprovalsController {
  constructor(private readonly approvals: CareApprovalsService) {}

  @Get('approvals')
  @RequirePermission('clinical', 'approve')
  queue(@CurrentUser() user: RequestUser, @Query() query: ListCareApprovalsDto) {
    return this.approvals.queue(user, query);
  }

  @Get('plans/:planId/change-requests')
  @RequirePermission('clinical', 'view')
  changeRequests(@CurrentUser() user: RequestUser, @Param('planId') planId: string) {
    return this.approvals.changeRequests(user, planId);
  }

  @Post('plans/:planId/change-requests')
  @RequirePermission('clinical', 'create')
  requestChange(@CurrentUser() user: RequestUser, @Param('planId') planId: string, @Body() dto: CreateChangeRequestDto) {
    return this.approvals.requestChange(user, planId, dto);
  }

  @Post('change-requests/:id/decide')
  @HttpCode(200)
  @RequirePermission('clinical', 'approve')
  decide(@CurrentUser() user: RequestUser, @Param('id') id: string, @Body() dto: DecideChangeRequestDto) {
    return this.approvals.decideChange(user, id, dto);
  }

  @Get('settings/:careHomeId')
  @RequirePermission('clinical', 'view')
  settings(@CurrentUser() user: RequestUser, @Param('careHomeId') careHomeId: string) {
    return this.approvals.settings(user, careHomeId);
  }

  @Put('settings/:careHomeId')
  @RequirePermission('clinical', 'configure')
  saveSettings(@CurrentUser() user: RequestUser, @Param('careHomeId') careHomeId: string, @Body() dto: CareSettingsDto) {
    return this.approvals.saveSettings(user, careHomeId, dto.allowCarePlanSelfApproval);
  }
}
