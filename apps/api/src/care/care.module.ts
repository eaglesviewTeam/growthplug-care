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
import { CareFormAssignmentsController } from './care-form-assignments.controller';
import { CareFormAssignmentsService } from './care-form-assignments.service';
import { CareStaffFormsController } from './care-staff-forms.controller';
import { CareStaffFormsService } from './care-staff-forms.service';
import { CareReadingCategoriesController } from './care-reading-categories.controller';
import { CareReadingCategoriesService } from './care-reading-categories.service';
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
import { CareMedicationRegisterService } from './care-medication-register.service';
import { CareMedicationSchedulesService } from './care-medication-schedules.service';
import { CareMedicationAdministrationService } from './care-medication-administration.service';
import { CareMedicationGpReviewService } from './care-medication-gp-review.service';
import { CareAssessmentWordingService } from './care-assessment-wording.service';
import { CareAssessmentWordingController } from './care-assessment-wording.controller';
import { CareMedicationStockService } from './care-medication-stock.service';
import { CareMedicationErrorsService } from './care-medication-errors.service';
import { CareMedicationOversightController } from './care-medication-oversight.controller';
import { CareResidentHealthService } from './care-resident-health.service';
import { CareResidentHealthController } from './care-resident-health.controller';
import { CareDailyRecordsService } from './care-daily-records.service';
import { CareDailyRecordsController } from './care-daily-records.controller';
import { CareMedicationSweepService } from './care-medication-sweep.service';
import { CareMedicationAdministrationController } from './care-medication-administration.controller';
import { CareService } from './care.service';
import { CareNotesController } from './care-notes.controller';
import { CARE_NOTE_PROVIDERS } from './care-notes.providers';
import { CareNotesService } from './care-notes.service';

@Module({
  controllers: [CareDailyRecordsController, CareMedicationOversightController, CareResidentHealthController, CareAssessmentWordingController, CareMedicationAdministrationController, CareController, CareFormsController, CareFormAssignmentsController, CareReadingCategoriesController, CareStaffFormsController, CareJourneyController, CareDailyController, CareHandoverController, CareApprovalsController, CareNotesController, CareCronController],
  providers: [...CARE_NOTE_PROVIDERS, CareNotesService, CareScopeService, CareApprovalsService, CareHandoverService, CareDailyService, CareAssignmentsService, CareFormsService, CareFormAssignmentsService, CareStaffFormsService, CareReadingCategoriesService, CareJourneyService, CareMedicalService, CareMedicationRegisterService, CareMedicationSchedulesService, CareMedicationAdministrationService, CareMedicationGpReviewService, CareDailyRecordsService, CareMedicationStockService, CareMedicationErrorsService, CareResidentHealthService, CareMedicationSweepService, CareAssessmentWordingService, CareService, CareResidentService, CarePlansService, CareAssessmentsService, CareObservationsService, CareOversightService, CareSchedulerService],
  exports: [CareService, CareSchedulerService],
})
export class CareModule {}
