import { Module } from '@nestjs/common';
import { ActionsModule } from '../actions/actions.module';
import { ComplaintWorkflowService } from './complaint-workflow.service';
import { ComplaintsController } from './complaints.controller';
import { ComplaintsSchedulerService } from './complaints-scheduler.service';
import { ComplaintsService } from './complaints.service';

@Module({
  imports: [ActionsModule],
  controllers: [ComplaintsController],
  providers: [ComplaintsService, ComplaintWorkflowService, ComplaintsSchedulerService],
  exports: [ComplaintsService, ComplaintsSchedulerService],
})
export class ComplaintsModule {}
