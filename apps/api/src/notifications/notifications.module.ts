import { Global, Module } from '@nestjs/common';
import { EscalationModule } from '../escalation/escalation.module';
import { NotificationHomeService } from './notification-home.service';
import { NotificationPreferencesService } from './notification-preferences.service';
import { NotificationSettingsController } from './notification-settings.controller';
import { NotificationsController } from './notifications.controller';
import { NotificationsService } from './notifications.service';

@Global()
@Module({
  imports: [EscalationModule],
  controllers: [NotificationsController, NotificationSettingsController],
  providers: [NotificationsService, NotificationPreferencesService, NotificationHomeService],
  exports: [NotificationsService],
})
export class NotificationsModule {}
