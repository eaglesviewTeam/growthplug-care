import { Body, Controller, Get, Param, Put, Query } from '@nestjs/common';
import type { RequestUser } from '@growthplug-care/shared-types';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { RequirePermission } from '../common/decorators/require-permission.decorator';
import { ListStaffChecksDto, SaveStaffCheckDto } from './dto/staff-check.dto';
import { WorkforceChecksService } from './workforce-checks.service';

/** Declared ahead of the main workforce controller so `checks` is never read as a person's id. */
@Controller('workforce/checks')
export class WorkforceChecksController {
  constructor(private readonly checks: WorkforceChecksService) {}

  @Get()
  @RequirePermission('workforce', 'view')
  list(@CurrentUser() user: RequestUser, @Query() query: ListStaffChecksDto) {
    return this.checks.list(user, query);
  }

  @Put(':userId/:checkType')
  @RequirePermission('workforce', 'create')
  save(@CurrentUser() user: RequestUser, @Param('userId') userId: string, @Param('checkType') checkType: string, @Body() dto: SaveStaffCheckDto) {
    return this.checks.save(user, userId, checkType, dto);
  }
}
