import { Module } from '@nestjs/common';
import { NotConfiguredTrainingProvider } from './providers/not-configured-training.provider';
import { TRAINING_PROVIDER } from './interfaces/training-provider.interface';
import { WorkforceAssessmentService } from './workforce-assessment.service';
import { WorkforceChecksController } from './workforce-checks.controller';
import { WorkforceChecksService } from './workforce-checks.service';
import { WorkforceController } from './workforce.controller';
import { WorkforceCoursesService } from './workforce-courses.service';
import { WorkforceCronController } from './workforce-cron.controller';
import { WorkforcePeopleService } from './workforce-people.service';
import { WorkforceRecordsService } from './workforce-records.service';
import { WorkforceSchedulerService } from './workforce-scheduler.service';
import { WorkforceSyncService } from './workforce-sync.service';
import { WorkforceWellbeingService } from './workforce-wellbeing.service';
import { WorkforceService } from './workforce.service';

@Module({
  controllers: [WorkforceChecksController, WorkforceController, WorkforceCronController],
  providers: [
    WorkforceService,
    WorkforceChecksService,
    WorkforcePeopleService,
    WorkforceAssessmentService,
    WorkforceCoursesService,
    WorkforceRecordsService,
    WorkforceSyncService,
    WorkforceWellbeingService,
    WorkforceSchedulerService,
    { provide: TRAINING_PROVIDER, useClass: NotConfiguredTrainingProvider },
  ],
  exports: [WorkforceService, WorkforceAssessmentService, WorkforcePeopleService],
})
export class WorkforceModule {}
