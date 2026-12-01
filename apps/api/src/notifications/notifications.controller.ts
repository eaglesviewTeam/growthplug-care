import { Controller, Get, HttpCode, Param, Post, Query } from '@nestjs/common';
import type { RequestUser } from '@growthplug-care/shared-types';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { ListNotificationsDto, NotificationHomeQueryDto } from './dto/list-notifications.dto';
import { NotificationsService } from './notifications.service';

@Controller('notifications')
export class NotificationsController {
  constructor(private readonly notifications: NotificationsService) {}

  @Get()
  list(@CurrentUser() user: RequestUser, @Query() query: ListNotificationsDto) {
    return this.notifications.list(user.id, query);
  }

  @Get('unread-count')
  async unreadCount(@CurrentUser() user: RequestUser, @Query() query: NotificationHomeQueryDto) {
    return { count: await this.notifications.unreadCount(user.id, query.careHomeId) };
  }

  @Post('read-all')
  @HttpCode(204)
  async readAll(@CurrentUser() user: RequestUser, @Query() query: NotificationHomeQueryDto) {
    await this.notifications.markAllRead(user.id, query.careHomeId);
  }

  @Post(':id/read')
  @HttpCode(204)
  async read(@CurrentUser() user: RequestUser, @Param('id') id: string) {
    await this.notifications.markRead(user.id, id);
  }
}
