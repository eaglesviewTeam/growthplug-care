import { Module } from '@nestjs/common';
import { EscalationCollectorService } from './escalation-collector.service';
import { EscalationRulesService } from './escalation-rules.service';
import { EscalationSweepService } from './escalation-sweep.service';
import { EscalationCronController, EscalationRulesController } from './escalation.controller';

@Module({
  controllers: [EscalationRulesController, EscalationCronController],
  providers: [EscalationRulesService, EscalationCollectorService, EscalationSweepService],
  exports: [EscalationSweepService],
})
export class EscalationModule {}
