import { Module } from '@nestjs/common';
import { CareAssessmentsService } from './care-assessments.service';
import { CareCronController } from './care-cron.controller';
import { CareObservationsService } from './care-observations.service';
import { CareOversightService } from './care-oversight.service';
import { CarePlansService } from './care-plans.service';
import { CareResidentService } from './care-resident.service';
import { CareSchedulerService } from './care-scheduler.service';
import { CareController } from './care.controller';
import { CareService } from './care.service';

@Module({
  controllers: [CareController, CareCronController],
  providers: [CareService, CareResidentService, CarePlansService, CareAssessmentsService, CareObservationsService, CareOversightService, CareSchedulerService],
  exports: [CareService, CareSchedulerService],
})
export class CareModule {}
