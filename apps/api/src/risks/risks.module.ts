import { Module } from '@nestjs/common';
import { ActionsModule } from '../actions/actions.module';
import { RiskHeatMapService } from './risk-heat-map.service';
import { RiskLifecycleService } from './risk-lifecycle.service';
import { RiskScoringModelService } from './risk-scoring-model.service';
import { RisksController } from './risks.controller';
import { RisksCronController } from './risks-cron.controller';
import { RisksSchedulerService } from './risks-scheduler.service';
import { RisksService } from './risks.service';

@Module({
  imports: [ActionsModule],
  controllers: [RisksController, RisksCronController],
  providers: [RisksService, RiskLifecycleService, RiskHeatMapService, RiskScoringModelService, RisksSchedulerService],
  exports: [RisksService],
})
export class RisksModule {}
