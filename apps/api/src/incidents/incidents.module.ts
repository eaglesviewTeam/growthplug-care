import { Module } from '@nestjs/common';
import { ActionsModule } from '../actions/actions.module';
import { IncidentCategoriesService } from './incident-categories.service';
import { IncidentEscalationService } from './incident-escalation.service';
import { IncidentWorkflowService } from './incident-workflow.service';
import { IncidentsController } from './incidents.controller';
import { IncidentsService } from './incidents.service';

@Module({
  imports: [ActionsModule],
  controllers: [IncidentsController],
  providers: [IncidentsService, IncidentWorkflowService, IncidentCategoriesService, IncidentEscalationService],
  exports: [IncidentsService],
})
export class IncidentsModule {}
