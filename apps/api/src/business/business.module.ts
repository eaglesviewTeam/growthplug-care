import { Module } from '@nestjs/common';
import { ProcurementModule } from '../procurement/procurement.module';
import { BusinessBudgetsService } from './business-budgets.service';
import { BusinessContractsService } from './business-contracts.service';
import { BusinessCronController } from './business-cron.controller';
import { BusinessItAssetsService } from './business-it-assets.service';
import { BusinessLicencesService } from './business-licences.service';
import { BusinessSchedulerService } from './business-scheduler.service';
import { BusinessController } from './business.controller';
import { BusinessService } from './business.service';

@Module({
  imports: [ProcurementModule],
  controllers: [BusinessController, BusinessCronController],
  providers: [BusinessService, BusinessBudgetsService, BusinessContractsService, BusinessLicencesService, BusinessItAssetsService, BusinessSchedulerService],
  exports: [BusinessService],
})
export class BusinessModule {}
