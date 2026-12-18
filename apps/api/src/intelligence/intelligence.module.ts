import { Module } from '@nestjs/common';
import { ActionsModule } from '../actions/actions.module';
import { DashboardModule } from '../dashboard/dashboard.module';
import { IntelligenceAiService } from './ai/intelligence-ai.service';
import { EvidenceClassificationService } from './evidence-classification.service';
import { ImprovementPlansService } from './improvement-plans.service';
import { EvidenceClassificationController, ImprovementPlansController, IntelligenceController, ManagementReportsController, RegulatoryController } from './intelligence.controller';
import { IntelligenceCronController } from './intelligence-cron.controller';
import { IntelligenceService } from './intelligence.service';
import { ManagementReportsService } from './management-reports.service';
import { PlanInputsService } from './plan-inputs.service';
import { RegulatorySchedulerService } from './regulatory-scheduler.service';
import { RegulatoryService } from './regulatory.service';

@Module({
  imports: [ActionsModule, DashboardModule],
  controllers: [IntelligenceController, EvidenceClassificationController, RegulatoryController, ImprovementPlansController, ManagementReportsController, IntelligenceCronController],
  providers: [
    IntelligenceAiService,
    EvidenceClassificationService,
    RegulatoryService,
    RegulatorySchedulerService,
    PlanInputsService,
    ImprovementPlansService,
    ManagementReportsService,
    IntelligenceService,
  ],
  exports: [IntelligenceService],
})
export class IntelligenceModule {}
