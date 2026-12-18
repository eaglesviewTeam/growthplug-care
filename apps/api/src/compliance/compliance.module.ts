import { Module } from '@nestjs/common';
import { ActionsModule } from '../actions/actions.module';
import { ApprovalsQueueService } from './approvals-queue.service';
import { CqcAssessmentViewsService } from './cqc-assessment-views.service';
import { CqcAssessmentsService } from './cqc-assessments.service';
import { CqcFrameworksService } from './cqc-frameworks.service';
import { CqcInspectionWorkflowService } from './cqc-inspection-workflow.service';
import { InspectionReportReaderService } from './inspection-report-reader.service';
import { InspectionOutcomesService } from './inspection-outcomes.service';
import { CqcCatalogueService } from './cqc-catalogue.service';
import { CqcMethodologyService } from './cqc-methodology.service';
import { CqcOverviewService } from './cqc-overview.service';
import { CqcController } from './cqc.controller';
import { ComplianceController } from './compliance.controller';
import { ComplianceOverviewService } from './compliance-overview.service';
import { ComplianceRegisterService } from './compliance-register.service';
import { ComplianceRequirementsService } from './compliance-requirements.service';
import { ComplianceReviewsService } from './compliance-reviews.service';
import { ComplianceSchedulerService } from './compliance-scheduler.service';

@Module({
  imports: [ActionsModule],
  controllers: [ComplianceController, CqcController],
  providers: [ApprovalsQueueService, ComplianceOverviewService, CqcAssessmentViewsService, CqcAssessmentsService, CqcFrameworksService, CqcInspectionWorkflowService, InspectionOutcomesService, InspectionReportReaderService, CqcMethodologyService, CqcOverviewService, CqcCatalogueService, ComplianceRegisterService, ComplianceRequirementsService, ComplianceReviewsService, ComplianceSchedulerService],
  exports: [ComplianceRegisterService, ComplianceSchedulerService, CqcAssessmentsService],
})
export class ComplianceModule {}
