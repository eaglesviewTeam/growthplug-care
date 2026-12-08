import { Body, Controller, Delete, Get, HttpCode, Param, Patch, Post, Query } from '@nestjs/common';
import type { RequestUser } from '@growthplug-care/shared-types';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { RequirePermission } from '../common/decorators/require-permission.decorator';
import { AddEvidenceLinksDto, EvidenceFromRecordDto, EvidenceRegisterQueryDto, UpdateEvidenceDetailsDto } from './dto/evidence-register.dto';
import { EvidenceRegisterService } from './evidence-register.service';

/** Declared before EvidenceController so "register" and "records" are not read as an evidence id. */
@Controller('evidence')
export class EvidenceRegisterController {
  constructor(private readonly register: EvidenceRegisterService) {}

  @Get('register')
  @RequirePermission('evidence', 'view')
  list(@CurrentUser() user: RequestUser, @Query() query: EvidenceRegisterQueryDto) {
    return this.register.register(user, query);
  }

  @Get('register/stats')
  @RequirePermission('evidence', 'view')
  stats(@CurrentUser() user: RequestUser, @Query() query: EvidenceRegisterQueryDto) {
    return this.register.stats(user, query);
  }

  @Get('records')
  @RequirePermission('evidence', 'view')
  records(@CurrentUser() user: RequestUser) {
    return this.register.linkableRecords(user);
  }

  @Post('from-record')
  @RequirePermission('evidence', 'create')
  fromRecord(@CurrentUser() user: RequestUser, @Body() dto: EvidenceFromRecordDto) {
    return this.register.fromRecord(user, dto);
  }

  @Post(':id/links')
  @HttpCode(204)
  @RequirePermission('evidence', 'create')
  async addLinks(@CurrentUser() user: RequestUser, @Param('id') id: string, @Body() dto: AddEvidenceLinksDto) {
    await this.register.addLinks(user, id, dto);
  }

  @Delete(':id/links/:linkId')
  @HttpCode(204)
  @RequirePermission('evidence', 'create')
  async removeLink(@CurrentUser() user: RequestUser, @Param('id') id: string, @Param('linkId') linkId: string) {
    await this.register.removeLink(user, id, linkId);
  }

  @Patch(':id/details')
  @HttpCode(204)
  @RequirePermission('evidence', 'create')
  async details(@CurrentUser() user: RequestUser, @Param('id') id: string, @Body() dto: UpdateEvidenceDetailsDto) {
    await this.register.updateDetails(user, id, dto);
  }
}
