import { Module } from '@nestjs/common';
import { ActionsModule } from '../actions/actions.module';
import { RisksModule } from '../risks/risks.module';
import { BenchmarkMetricsService } from './benchmark-metrics.service';
import { BenchmarkService } from './benchmark.service';
import { AuditRecommendationGenerator } from './generators/audit-recommendation.generator';
import { PortfolioGenerator } from './generators/portfolio.generator';
import { PredictiveGenerator } from './generators/predictive.generator';
import { RiskSignalGenerator } from './generators/risk-signal.generator';
import { WorkflowGenerator } from './generators/workflow.generator';
import { InsightsCronController } from './insights-cron.controller';
import { InsightsController } from './insights.controller';
import { InsightsSchedulerService } from './insights-scheduler.service';
import { InsightsService } from './insights.service';
import { PortfolioService } from './portfolio.service';

@Module({
  imports: [ActionsModule, RisksModule],
  controllers: [InsightsController, InsightsCronController],
  providers: [
    InsightsService,
    InsightsSchedulerService,
    BenchmarkService,
    BenchmarkMetricsService,
    PortfolioService,
    PredictiveGenerator,
    RiskSignalGenerator,
    AuditRecommendationGenerator,
    WorkflowGenerator,
    PortfolioGenerator,
  ],
  exports: [InsightsService],
})
export class InsightsModule {}
