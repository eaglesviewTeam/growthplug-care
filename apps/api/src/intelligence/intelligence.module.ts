import Anthropic from '@anthropic-ai/sdk';
import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { ActionsModule } from '../actions/actions.module';
import { DashboardModule } from '../dashboard/dashboard.module';
import { IntelligenceAiService } from './ai/intelligence-ai.service';
import { AI_MAX_RETRIES, AI_TIMEOUT_MS } from './constants/intelligence.constants';
import { EvidenceClassificationService } from './evidence-classification.service';
import { ImprovementPlansService } from './improvement-plans.service';
import { INTELLIGENCE_MESSAGES_CLIENT, type IntelligenceMessagesClient } from './interfaces/intelligence.interfaces';
import { EvidenceClassificationController, ImprovementPlansController, IntelligenceController, ManagementReportsController, RegulatoryController } from './intelligence.controller';
import { IntelligenceCronController } from './intelligence-cron.controller';
import { IntelligenceService } from './intelligence.service';
import { ManagementReportsService } from './management-reports.service';
import { PlanInputsService } from './plan-inputs.service';
import { RegulatorySchedulerService } from './regulatory-scheduler.service';
import { RegulatoryService } from './regulatory.service';

const DEFAULT_MODEL = 'claude-sonnet-5-5';

@Module({
  imports: [ActionsModule, DashboardModule],
  controllers: [IntelligenceController, EvidenceClassificationController, RegulatoryController, ImprovementPlansController, ManagementReportsController, IntelligenceCronController],
  providers: [
    {
      provide: INTELLIGENCE_MESSAGES_CLIENT,
      inject: [ConfigService],
      // No key means no client: every feature then answers with its rule-based fallback.
      useFactory: (config: ConfigService): IntelligenceMessagesClient | null => {
        const apiKey = config.get<string>('ANTHROPIC_API_KEY');
        return apiKey ? (new Anthropic({ apiKey, timeout: AI_TIMEOUT_MS, maxRetries: AI_MAX_RETRIES }) as unknown as IntelligenceMessagesClient) : null;
      },
    },
    { provide: 'INTELLIGENCE_MODEL', inject: [ConfigService], useFactory: (config: ConfigService) => config.get<string>('ANTHROPIC_MODEL') || DEFAULT_MODEL },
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
