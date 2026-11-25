import { Module } from '@nestjs/common';
import { ActionsModule } from '../actions/actions.module';
import { CleaningChecksService } from './cleaning-checks.service';
import { CleaningSchedulesService } from './cleaning-schedules.service';
import { HousekeepingController } from './housekeeping.controller';
import { HousekeepingCronController } from './housekeeping-cron.controller';
import { HousekeepingSchedulerService } from './housekeeping-scheduler.service';
import { HousekeepingService } from './housekeeping.service';
import { IpcAuditsService } from './ipc-audits.service';
import { IpcOutbreaksService } from './ipc-outbreaks.service';

@Module({
  imports: [ActionsModule],
  controllers: [HousekeepingController, HousekeepingCronController],
  providers: [HousekeepingService, CleaningSchedulesService, CleaningChecksService, IpcOutbreaksService, IpcAuditsService, HousekeepingSchedulerService],
  exports: [HousekeepingService, HousekeepingSchedulerService],
})
export class HousekeepingModule {}
