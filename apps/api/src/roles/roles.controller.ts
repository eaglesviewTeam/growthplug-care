import { Body, Controller, Delete, Get, HttpCode, Param, Patch, Post } from '@nestjs/common';
import type { RequestUser } from '@growthplug-care/shared-types';
import { CurrentOrganisation, CurrentUser } from '../common/decorators/current-user.decorator';
import { RequirePermission } from '../common/decorators/require-permission.decorator';
import { CreateRoleDto, UpdateRoleDto } from './dto/role.dto';
import { RolesService } from './roles.service';

@Controller('roles')
export class RolesController {
  constructor(private readonly roles: RolesService) {}

  @Get()
  @RequirePermission('role', 'view')
  list(@CurrentOrganisation() organisationId: string) {
    return this.roles.list(organisationId);
  }

  @Get('catalogue')
  @RequirePermission('role', 'view')
  catalogue() {
    return this.roles.catalogue();
  }

  @Post()
  @RequirePermission('role', 'create', 'organisation')
  create(@CurrentUser() user: RequestUser, @Body() dto: CreateRoleDto) {
    return this.roles.create(user, dto);
  }

  @Patch(':id')
  @RequirePermission('role', 'edit', 'organisation')
  update(@CurrentUser() user: RequestUser, @Param('id') id: string, @Body() dto: UpdateRoleDto) {
    return this.roles.update(user, id, dto);
  }

  @Delete(':id')
  @HttpCode(204)
  @RequirePermission('role', 'archive', 'organisation')
  async remove(@CurrentUser() user: RequestUser, @Param('id') id: string) {
    await this.roles.remove(user, id);
  }
}
