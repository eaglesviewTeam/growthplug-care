import { Body, Controller, Delete, Get, HttpCode, Param, Post, Query } from '@nestjs/common';
import type { RequestUser } from '@growthplug-care/shared-types';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { RequirePermission } from '../common/decorators/require-permission.decorator';
import { AddUrlDto, AttachmentTargetDto, LinkFilesDto, UnlinkFileDto } from './dto/evidence-attachments.dto';
import { EvidenceAttachmentsService } from './evidence-attachments.service';

/** Declared before EvidenceController so "attachments" is never read as an evidence id. */
@Controller('evidence/attachments')
export class EvidenceAttachmentsController {
  constructor(private readonly attachments: EvidenceAttachmentsService) {}

  @Get()
  @RequirePermission('evidence', 'view')
  list(@CurrentUser() user: RequestUser, @Query() query: AttachmentTargetDto) {
    return this.attachments.list(user, query);
  }

  @Post('link')
  @HttpCode(204)
  @RequirePermission('evidence', 'create')
  async link(@CurrentUser() user: RequestUser, @Body() dto: LinkFilesDto) {
    await this.attachments.link(user, dto);
  }

  @Post('unlink')
  @HttpCode(204)
  @RequirePermission('evidence', 'create')
  async unlink(@CurrentUser() user: RequestUser, @Body() dto: UnlinkFileDto) {
    await this.attachments.unlink(user, dto);
  }

  @Post('urls')
  @RequirePermission('evidence', 'create')
  addUrl(@CurrentUser() user: RequestUser, @Body() dto: AddUrlDto) {
    return this.attachments.addUrl(user, dto);
  }

  @Delete('urls/:id')
  @HttpCode(204)
  @RequirePermission('evidence', 'create')
  async removeUrl(@CurrentUser() user: RequestUser, @Param('id') id: string) {
    await this.attachments.removeUrl(user, id);
  }
}
