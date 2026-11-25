import { Body, Controller, Get, Put } from '@nestjs/common';
import type { RequestUser } from '@growthplug-care/shared-types';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { SavePreferencesDto } from './dto/notification-preference.dto';
import { NotificationPreferencesService } from './notification-preferences.service';

/** A person's own choices; any signed-in user may read and change theirs, and only theirs. */
@Controller('notification-settings/preferences')
export class NotificationSettingsController {
  constructor(private readonly preferences: NotificationPreferencesService) {}

  @Get()
  list(@CurrentUser() user: RequestUser) {
    return this.preferences.list(user.id);
  }

  @Put()
  save(@CurrentUser() user: RequestUser, @Body() dto: SavePreferencesDto) {
    return this.preferences.save(user.id, dto);
  }
}
