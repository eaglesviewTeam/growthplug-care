import { Module } from '@nestjs/common';
import { ActionsModule } from '../actions/actions.module';
import { TransportBookingsService } from './transport-bookings.service';
import { TransportConflictService } from './transport-conflict.service';
import { TransportCronController } from './transport-cron.controller';
import { TransportNamesService } from './transport-names.service';
import { TransportSchedulerService } from './transport-scheduler.service';
import { TransportVehiclesService } from './transport-vehicles.service';
import { TransportController } from './transport.controller';
import { TransportService } from './transport.service';

@Module({
  imports: [ActionsModule],
  controllers: [TransportController, TransportCronController],
  providers: [TransportService, TransportVehiclesService, TransportBookingsService, TransportConflictService, TransportNamesService, TransportSchedulerService],
  exports: [TransportService],
})
export class TransportModule {}
