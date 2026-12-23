import { Body, Controller, Delete, Get, HttpCode, Param, Post, Put } from '@nestjs/common';
import type { RequestUser } from '@growthplug-care/shared-types';
import { AccountType } from '../common/decorators/account-type.decorator';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { SaveAnnouncementDto, SaveSupportResourceDto } from './dto/platform-content.dto';
import { PlatformAnnouncementsService } from './platform-announcements.service';
import { PlatformSupportResourcesService } from './platform-support-resources.service';

/** What an organisation user reads: What's new and the Support page. No permission beyond being signed in. */
@Controller()
export class PlatformContentReadController {
  constructor(private readonly announcements: PlatformAnnouncementsService, private readonly resources: PlatformSupportResourcesService) {}

  @Get('whats-new')
  whatsNew(@CurrentUser() user: RequestUser) {
    return this.announcements.whatsNew(user);
  }

  @Post('whats-new/seen')
  @HttpCode(204)
  async seen(@CurrentUser() user: RequestUser) {
    await this.announcements.markSeen(user);
  }

  @Get('support-resources')
  supportResources() {
    return this.resources.published();
  }
}

/** Writing What's new and the Support page. Any platform admin may, always: there is no separate permission to hold. */
@AccountType('admin')
@Controller('admin')
export class PlatformContentAdminController {
  constructor(private readonly announcements: PlatformAnnouncementsService, private readonly resources: PlatformSupportResourcesService) {}

  @Get('announcements')
  announcementList() {
    return this.announcements.listAll();
  }

  @Post('announcements')
  createAnnouncement(@CurrentUser() actor: RequestUser, @Body() dto: SaveAnnouncementDto) {
    return this.announcements.create(actor, dto);
  }

  @Put('announcements/:id')
  updateAnnouncement(@CurrentUser() actor: RequestUser, @Param('id') id: string, @Body() dto: SaveAnnouncementDto) {
    return this.announcements.update(actor, id, dto);
  }

  @Delete('announcements/:id')
  @HttpCode(204)
  async removeAnnouncement(@CurrentUser() actor: RequestUser, @Param('id') id: string) {
    await this.announcements.remove(actor, id);
  }

  @Get('support-resources')
  resourceList() {
    return this.resources.listAll();
  }

  @Post('support-resources')
  createResource(@CurrentUser() actor: RequestUser, @Body() dto: SaveSupportResourceDto) {
    return this.resources.create(actor, dto);
  }

  @Put('support-resources/:id')
  updateResource(@CurrentUser() actor: RequestUser, @Param('id') id: string, @Body() dto: SaveSupportResourceDto) {
    return this.resources.update(actor, id, dto);
  }

  @Delete('support-resources/:id')
  @HttpCode(204)
  async removeResource(@CurrentUser() actor: RequestUser, @Param('id') id: string) {
    await this.resources.remove(actor, id);
  }
}
