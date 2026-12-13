import { Body, Controller, Get, HttpCode, Param, Patch, Post, Query } from '@nestjs/common';
import type { RequestUser } from '@growthplug-care/shared-types';
import { AccountType } from '../common/decorators/account-type.decorator';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { PaginationOptionsDto } from '../common/dto/pagination.dto';
import { CreatePlatformAdminDto, ResendInvitationDto, SetPlatformAdminActiveDto, UpdateOrganisationPackageDto } from './dto/platform.dto';
import { PlatformService } from './platform.service';

/** Platform-wide views and administrator management. Platform operators only. */
@AccountType('admin')
@Controller('admin')
export class PlatformController {
  constructor(private readonly platform: PlatformService) {}

  @Get('platform/summary')
  summary() {
    return this.platform.summary();
  }

  @Get('platform/packages')
  packages() {
    return this.platform.packages();
  }

  @Get('platform/audit-logs')
  auditLogs(@Query() query: PaginationOptionsDto) {
    return this.platform.auditLogs(query);
  }

  @Get('platform/admins')
  admins(@Query() query: PaginationOptionsDto) {
    return this.platform.admins(query);
  }

  @Post('platform/admins')
  createAdmin(@CurrentUser() actor: RequestUser, @Body() dto: CreatePlatformAdminDto) {
    return this.platform.createAdmin(actor, dto);
  }

  @Patch('platform/admins/:id/active')
  setAdminActive(@CurrentUser() actor: RequestUser, @Param('id') id: string, @Body() dto: SetPlatformAdminActiveDto) {
    return this.platform.setAdminActive(actor, id, dto.isActive);
  }

  @Post('platform/admins/:id/reset-password')
  @HttpCode(200)
  resetAdminPassword(@CurrentUser() actor: RequestUser, @Param('id') id: string) {
    return this.platform.resetAdminPassword(actor, id);
  }

  @Get('organisations/:id')
  organisation(@Param('id') id: string) {
    return this.platform.organisationDetail(id);
  }

  @Patch('organisations/:id/package')
  setPackage(@CurrentUser() actor: RequestUser, @Param('id') id: string, @Body() dto: UpdateOrganisationPackageDto) {
    return this.platform.setPackage(actor, id, dto);
  }

  @Post('organisations/:id/resend-invitation')
  @HttpCode(204)
  resendInvitation(@CurrentUser() actor: RequestUser, @Param('id') id: string, @Body() dto: ResendInvitationDto) {
    return this.platform.resendInvitation(actor, id, dto.userId);
  }
}
