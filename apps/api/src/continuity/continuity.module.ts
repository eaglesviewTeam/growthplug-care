import { Module } from '@nestjs/common';
import { ActionsModule } from '../actions/actions.module';
import { ContinuityChecksService } from './continuity-checks.service';
import { ContinuityCronController } from './continuity-cron.controller';
import { ContinuityNamesService } from './continuity-names.service';
import { ContinuityPlansService } from './continuity-plans.service';
import { ContinuitySchedulerService } from './continuity-scheduler.service';
import { ContinuityController } from './continuity.controller';
import { ContinuityService } from './continuity.service';

@Module({
  imports: [ActionsModule],
  controllers: [ContinuityController, ContinuityCronController],
  providers: [ContinuityService, ContinuityPlansService, ContinuityChecksService, ContinuityNamesService, ContinuitySchedulerService],
  exports: [ContinuityService],
})
export class ContinuityModule {}
