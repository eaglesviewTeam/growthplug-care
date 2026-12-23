import { Module } from '@nestjs/common';
import { ActionChecklistService } from './action-checklist.service';
import { ActionPeopleService } from './action-people.service';
import { ActionRaisingService } from './action-raising.service';
import { ActionSlaService } from './action-sla.service';
import { ActionSourcesService } from './action-sources.service';
import { ActionReferenceOptionsService } from './action-reference-options.service';
import { ActionsController } from './actions.controller';
import { ActionsService } from './actions.service';

@Module({
  controllers: [ActionsController],
  providers: [ActionsService, ActionSourcesService, ActionRaisingService, ActionSlaService, ActionChecklistService, ActionPeopleService, ActionReferenceOptionsService],
  exports: [ActionsService, ActionRaisingService, ActionSlaService],
})
export class ActionsModule {}
