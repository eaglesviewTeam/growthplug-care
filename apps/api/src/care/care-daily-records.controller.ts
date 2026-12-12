import { Controller, Get, Query } from '@nestjs/common';
import type { RequestUser } from '@growthplug-care/shared-types';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { RequirePermission } from '../common/decorators/require-permission.decorator';
import { CareDailyRecordsService } from './care-daily-records.service';
import { DailyRecordsQueryDto } from './dto/care-daily-records.dto';

@Controller('care/daily-records')
export class CareDailyRecordsController {
  constructor(private readonly records: CareDailyRecordsService) {}

  @Get()
  @RequirePermission('clinical', 'view')
  forDay(@CurrentUser() user: RequestUser, @Query() query: DailyRecordsQueryDto) {
    return this.records.forDay(user, query);
  }
}
