import { Module } from '@nestjs/common';
import { ResidentAdmissionService } from './resident-admission.service';
import { ResidentHistoryService } from './resident-history.service';
import { ResidentRecordsService } from './resident-records.service';
import { ResidentRoomsController } from './resident-rooms.controller';
import { ResidentRoomsService } from './resident-rooms.service';
import { ResidentSecretService } from './resident-secret.service';
import { ResidentsController } from './residents.controller';
import { ResidentsCronController } from './residents-cron.controller';
import { ResidentsSchedulerService } from './residents-scheduler.service';
import { ResidentsService } from './residents.service';

// The rooms controller comes first so its static path wins over ":id".
@Module({
  controllers: [ResidentRoomsController, ResidentsController, ResidentsCronController],
  providers: [ResidentsService, ResidentAdmissionService, ResidentRecordsService, ResidentRoomsService, ResidentHistoryService, ResidentSecretService, ResidentsSchedulerService],
  exports: [ResidentsService, ResidentRoomsService, ResidentsSchedulerService],
})
export class ResidentsModule {}
