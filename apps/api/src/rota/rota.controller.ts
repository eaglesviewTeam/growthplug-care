import { Body, Controller, Get, HttpCode, Param, Patch, Post, Query } from '@nestjs/common';
import type { RequestUser } from '@growthplug-care/shared-types';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { RequirePermission } from '../common/decorators/require-permission.decorator';
import { AssignShiftDto, CreateShiftsDto, ListShiftsDto, RotaHomeDto, ShiftRangeDto, UpdateShiftDto } from './dto/rota-shift.dto';
import { RotaShiftsService } from './rota-shifts.service';

@Controller('rota')
export class RotaController {
  constructor(private readonly shifts: RotaShiftsService) {}

  @Get('staff')
  @RequirePermission('rota', 'view')
  staff(@CurrentUser() user: RequestUser, @Query() query: RotaHomeDto) {
    return this.shifts.staff(user, query.careHomeId);
  }

  @Get('my-shifts')
  @RequirePermission('rota', 'submit')
  mine(@CurrentUser() user: RequestUser, @Query() query: ListShiftsDto) {
    return this.shifts.mine(user, query);
  }

  @Get('shifts')
  @RequirePermission('rota', 'view')
  list(@CurrentUser() user: RequestUser, @Query() query: ListShiftsDto) {
    return this.shifts.list(user, query);
  }

  @Post('shifts')
  @RequirePermission('rota', 'create')
  create(@CurrentUser() user: RequestUser, @Body() dto: CreateShiftsDto) {
    return this.shifts.create(user, dto);
  }

  @Patch('shifts/:id')
  @RequirePermission('rota', 'edit')
  update(@CurrentUser() user: RequestUser, @Param('id') id: string, @Body() dto: UpdateShiftDto) {
    return this.shifts.update(user, id, dto);
  }

  @Post('shifts/:id/assign')
  @HttpCode(200)
  @RequirePermission('rota', 'edit')
  assign(@CurrentUser() user: RequestUser, @Param('id') id: string, @Body() dto: AssignShiftDto) {
    return this.shifts.assign(user, id, dto.userId);
  }

  @Post('shifts/:id/cancel')
  @HttpCode(200)
  @RequirePermission('rota', 'edit')
  cancel(@CurrentUser() user: RequestUser, @Param('id') id: string) {
    return this.shifts.cancel(user, id);
  }

  @Post('publish')
  @HttpCode(200)
  @RequirePermission('rota', 'approve')
  publish(@CurrentUser() user: RequestUser, @Body() dto: ShiftRangeDto) {
    return this.shifts.publish(user, dto);
  }
}
