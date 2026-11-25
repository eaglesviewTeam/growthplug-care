import { Module } from '@nestjs/common';
import { CateringController } from './catering.controller';
import { CateringCronController } from './catering-cron.controller';
import { CateringSchedulerService } from './catering-scheduler.service';
import { CateringService } from './catering.service';
import { DietaryService } from './dietary.service';
import { KitchenChecksService } from './kitchen-checks.service';
import { MealPlanService } from './meal-plan.service';
import { MenusService } from './menus.service';

@Module({
  controllers: [CateringController, CateringCronController],
  providers: [CateringService, DietaryService, MealPlanService, MenusService, KitchenChecksService, CateringSchedulerService],
  exports: [CateringService, CateringSchedulerService],
})
export class CateringModule {}
