import { Module } from '@nestjs/common';
import { ActionRaisingService } from './action-raising.service';
import { ActionSourcesService } from './action-sources.service';
import { ActionsController } from './actions.controller';
import { ActionsService } from './actions.service';

@Module({
  controllers: [ActionsController],
  providers: [ActionsService, ActionSourcesService, ActionRaisingService],
  exports: [ActionsService, ActionRaisingService],
})
export class ActionsModule {}
