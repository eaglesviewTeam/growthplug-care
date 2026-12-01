import { Module } from '@nestjs/common';
import { ActionsModule } from '../actions/actions.module';
import { ApprovalsQueueService } from './approvals-queue.service';
import { CqcAssessmentsService } from './cqc-assessments.service';
import { CqcCatalogueService } from './cqc-catalogue.service';
import { CqcMethodologyService } from './cqc-methodology.service';
import { CqcOverviewService } from './cqc-overview.service';
import { CqcController } from './cqc.controller';
import { ComplianceController } from './compliance.controller';
import { ComplianceRegisterService } from './compliance-register.service';
import { ComplianceRequirementsService } from './compliance-requirements.service';
import { ComplianceReviewsService } from './compliance-reviews.service';
import { ComplianceSchedulerService } from './compliance-scheduler.service';

@Module({
  imports: [ActionsModule],
  controllers: [ComplianceController, CqcController],
  providers: [ApprovalsQueueService, CqcAssessmentsService, CqcMethodologyService, CqcOverviewService, CqcCatalogueService, ComplianceRegisterService, ComplianceRequirementsService, ComplianceReviewsService, ComplianceSchedulerService],
  exports: [ComplianceRegisterService, ComplianceSchedulerService, CqcAssessmentsService],
})
export class ComplianceModule {}
