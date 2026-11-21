import { Module } from '@nestjs/common';
import { ActionsModule } from '../actions/actions.module';
import { ComplianceController } from './compliance.controller';
import { ComplianceRegisterService } from './compliance-register.service';
import { ComplianceRequirementsService } from './compliance-requirements.service';
import { ComplianceReviewsService } from './compliance-reviews.service';
import { ComplianceSchedulerService } from './compliance-scheduler.service';

@Module({
  imports: [ActionsModule],
  controllers: [ComplianceController],
  providers: [ComplianceRegisterService, ComplianceRequirementsService, ComplianceReviewsService, ComplianceSchedulerService],
  exports: [ComplianceRegisterService, ComplianceSchedulerService],
})
export class ComplianceModule {}
