import { Body, Controller, Delete, Get, HttpCode, Param, Patch, Post, Query } from '@nestjs/common';
import type { RequestUser } from '@growthplug-care/shared-types';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { RequirePermission } from '../common/decorators/require-permission.decorator';
import { CreateRoomDto, ListRoomsDto, UpdateRoomDto } from './dto/room.dto';
import { ResidentRoomsService } from './resident-rooms.service';

/** Registered before the residents controller so "rooms" is never read as a resident id. Managing needs resident:assign in the home. */
@Controller('residents/rooms')
export class ResidentRoomsController {
  constructor(private readonly rooms: ResidentRoomsService) {}

  @Get()
  @RequirePermission('resident', 'view')
  list(@CurrentUser() user: RequestUser, @Query() query: ListRoomsDto) {
    return this.rooms.list(user, query);
  }

  @Get(':id/history')
  @RequirePermission('resident', 'view')
  history(@CurrentUser() user: RequestUser, @Param('id') id: string) {
    return this.rooms.history(user, id);
  }

  @Post()
  @RequirePermission('resident', 'assign')
  create(@CurrentUser() user: RequestUser, @Body() dto: CreateRoomDto) {
    return this.rooms.create(user, dto);
  }

  @Patch(':id')
  @RequirePermission('resident', 'assign')
  update(@CurrentUser() user: RequestUser, @Param('id') id: string, @Body() dto: UpdateRoomDto) {
    return this.rooms.update(user, id, dto);
  }

  @Delete(':id')
  @HttpCode(204)
  @RequirePermission('resident', 'assign')
  async remove(@CurrentUser() user: RequestUser, @Param('id') id: string) {
    await this.rooms.remove(user, id);
  }
}
