import { Module } from '@nestjs/common';
import { PlatformContentAdminController, PlatformContentReadController } from './platform-content.controller';
import { PlatformAnnouncementsService } from './platform-announcements.service';
import { PlatformSupportResourcesService } from './platform-support-resources.service';

@Module({
  controllers: [PlatformContentReadController, PlatformContentAdminController],
  providers: [PlatformAnnouncementsService, PlatformSupportResourcesService],
})
export class PlatformContentModule {}
