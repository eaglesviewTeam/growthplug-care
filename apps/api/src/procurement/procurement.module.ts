import { Module } from '@nestjs/common';
import { ProcurementApproversService } from './procurement-approvers.service';
import { ProcurementCronController } from './procurement-cron.controller';
import { ProcurementOrdersService } from './procurement-orders.service';
import { ProcurementRequestsService } from './procurement-requests.service';
import { ProcurementSchedulerService } from './procurement-scheduler.service';
import { ProcurementSpendService } from './procurement-spend.service';
import { ProcurementSuppliersService } from './procurement-suppliers.service';
import { ProcurementController } from './procurement.controller';
import { ProcurementService } from './procurement.service';

@Module({
  controllers: [ProcurementController, ProcurementCronController],
  providers: [ProcurementService, ProcurementSuppliersService, ProcurementRequestsService, ProcurementOrdersService, ProcurementSpendService, ProcurementApproversService, ProcurementSchedulerService],
  exports: [ProcurementService, ProcurementSpendService],
})
export class ProcurementModule {}
