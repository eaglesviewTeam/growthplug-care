import { Module } from '@nestjs/common';
import { NotConfiguredTrainingProvider } from './providers/not-configured-training.provider';
import { TRAINING_PROVIDER } from './interfaces/training-provider.interface';
import { WorkforceAssessmentService } from './workforce-assessment.service';
import { WorkforceController } from './workforce.controller';
import { WorkforceCoursesService } from './workforce-courses.service';
import { WorkforceCronController } from './workforce-cron.controller';
import { WorkforcePeopleService } from './workforce-people.service';
import { WorkforceRecordsService } from './workforce-records.service';
import { WorkforceSchedulerService } from './workforce-scheduler.service';
import { WorkforceSyncService } from './workforce-sync.service';
import { WorkforceService } from './workforce.service';

@Module({
  controllers: [WorkforceController, WorkforceCronController],
  providers: [
    WorkforceService,
    WorkforcePeopleService,
    WorkforceAssessmentService,
    WorkforceCoursesService,
    WorkforceRecordsService,
    WorkforceSyncService,
    WorkforceSchedulerService,
    { provide: TRAINING_PROVIDER, useClass: NotConfiguredTrainingProvider },
  ],
  exports: [WorkforceService, WorkforceAssessmentService, WorkforcePeopleService],
})
export class WorkforceModule {}
