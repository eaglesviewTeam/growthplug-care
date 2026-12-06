import { Module } from '@nestjs/common';
import { CareApprovalsController } from './care-approvals.controller';
import { CareApprovalsService } from './care-approvals.service';
import { CareAssessmentsService } from './care-assessments.service';
import { CareCronController } from './care-cron.controller';
import { CareObservationsService } from './care-observations.service';
import { CareOversightService } from './care-oversight.service';
import { CarePlansService } from './care-plans.service';
import { CareResidentService } from './care-resident.service';
import { CareSchedulerService } from './care-scheduler.service';
import { CareController } from './care.controller';
import { CareFormsController } from './care-forms.controller';
import { CareFormsService } from './care-forms.service';
import { CareJourneyController } from './care-journey.controller';
import { CareHandoverController } from './care-handover.controller';
import { CareHandoverService } from './care-handover.service';
import { CareAssignmentsService } from './care-assignments.service';
import { CareDailyController } from './care-daily.controller';
import { CareDailyService } from './care-daily.service';
import { CareScopeService } from './care-scope.service';
import { CareJourneyService } from './care-journey.service';
import { CareMedicalService } from './care-medical.service';
import { CareService } from './care.service';

@Module({
  controllers: [CareController, CareFormsController, CareJourneyController, CareDailyController, CareHandoverController, CareApprovalsController, CareCronController],
  providers: [CareScopeService, CareApprovalsService, CareHandoverService, CareDailyService, CareAssignmentsService, CareFormsService, CareJourneyService, CareMedicalService, CareService, CareResidentService, CarePlansService, CareAssessmentsService, CareObservationsService, CareOversightService, CareSchedulerService],
  exports: [CareService, CareSchedulerService],
})
export class CareModule {}
