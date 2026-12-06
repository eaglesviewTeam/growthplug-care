import { Module } from '@nestjs/common';
import { RotaEligibilityService } from './rota-eligibility.service';
import { RotaShiftsService } from './rota-shifts.service';
import { RotaViewService } from './rota-view.service';
import { RotaController } from './rota.controller';

@Module({
  controllers: [RotaController],
  providers: [RotaShiftsService, RotaEligibilityService, RotaViewService],
})
export class RotaModule {}
