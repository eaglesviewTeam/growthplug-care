import { Body, Controller, Get, HttpCode, Param, Post, Query } from '@nestjs/common';
import type { RequestUser } from '@growthplug-care/shared-types';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { RequirePermission } from '../common/decorators/require-permission.decorator';
import { CareHandoverService } from './care-handover.service';
import { CreateHandoverDto, ListHandoversDto } from './dto/care-handover.dto';

@Controller('care/handovers')
export class CareHandoverController {
  constructor(private readonly handovers: CareHandoverService) {}

  @Get()
  @RequirePermission('clinical', 'view')
  list(@CurrentUser() user: RequestUser, @Query() query: ListHandoversDto) {
    return this.handovers.list(user, query);
  }

  @Post()
  @RequirePermission('clinical', 'create')
  create(@CurrentUser() user: RequestUser, @Body() dto: CreateHandoverDto) {
    return this.handovers.create(user, dto);
  }

  @Post(':id/read')
  @HttpCode(200)
  @RequirePermission('clinical', 'view')
  read(@CurrentUser() user: RequestUser, @Param('id') id: string) {
    return this.handovers.markRead(user, id);
  }
}
