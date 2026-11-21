import { Body, Controller, Delete, Get, HttpCode, Param, Patch, Post, Query } from '@nestjs/common';
import type { RequestUser } from '@growthplug-care/shared-types';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { RequirePermission } from '../common/decorators/require-permission.decorator';
import { AssignmentDto, InviteUserDto, ListUsersDto, UpdateUserDto } from './dto/user.dto';
import { UsersService } from './users.service';

@Controller('users')
export class UsersController {
  constructor(private readonly users: UsersService) {}

  @Get()
  @RequirePermission('user', 'view')
  list(@CurrentUser() user: RequestUser, @Query() query: ListUsersDto) {
    return this.users.list(user, query);
  }

  @Get(':id')
  @RequirePermission('user', 'view')
  get(@CurrentUser() user: RequestUser, @Param('id') id: string) {
    return this.users.get(user, id);
  }

  @Post()
  @RequirePermission('user', 'create')
  invite(@CurrentUser() user: RequestUser, @Body() dto: InviteUserDto) {
    return this.users.invite(user, dto);
  }

  @Patch(':id')
  @RequirePermission('user', 'edit')
  update(@CurrentUser() user: RequestUser, @Param('id') id: string, @Body() dto: UpdateUserDto) {
    return this.users.update(user, id, dto);
  }

  @Post(':id/deactivate')
  @HttpCode(200)
  @RequirePermission('user', 'archive')
  deactivate(@CurrentUser() user: RequestUser, @Param('id') id: string) {
    return this.users.setActive(user, id, false);
  }

  @Post(':id/reactivate')
  @HttpCode(200)
  @RequirePermission('user', 'archive')
  reactivate(@CurrentUser() user: RequestUser, @Param('id') id: string) {
    return this.users.setActive(user, id, true);
  }

  @Post(':id/resend-invitation')
  @HttpCode(204)
  @RequirePermission('user', 'create')
  async resend(@CurrentUser() user: RequestUser, @Param('id') id: string) {
    await this.users.resendInvitation(user, id);
  }

  @Post(':id/assignments')
  @RequirePermission('user', 'assign')
  addAssignment(@CurrentUser() user: RequestUser, @Param('id') id: string, @Body() dto: AssignmentDto) {
    return this.users.addAssignment(user, id, dto);
  }

  @Delete(':id/assignments/:assignmentId')
  @RequirePermission('user', 'assign')
  removeAssignment(@CurrentUser() user: RequestUser, @Param('id') id: string, @Param('assignmentId') assignmentId: string) {
    return this.users.removeAssignment(user, id, assignmentId);
  }
}
