import { Module } from '@nestjs/common';
import { ActionsModule } from '../actions/actions.module';
import { MaintenanceController } from './maintenance.controller';
import { MaintenanceCronController } from './maintenance-cron.controller';
import { MaintenanceSchedulesService } from './maintenance-schedules.service';
import { MaintenanceService } from './maintenance.service';
import { MaintenanceSweepService } from './maintenance-sweep.service';
import { WorkOrderWorkflowService } from './work-order-workflow.service';

@Module({
  imports: [ActionsModule],
  controllers: [MaintenanceController, MaintenanceCronController],
  providers: [MaintenanceService, MaintenanceSchedulesService, WorkOrderWorkflowService, MaintenanceSweepService],
  exports: [MaintenanceService],
})
export class MaintenanceModule {}
