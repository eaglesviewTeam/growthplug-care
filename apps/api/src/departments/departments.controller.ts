import { Body, Controller, Delete, Get, HttpCode, Param, Patch, Post, Query } from '@nestjs/common';
import type { RequestUser } from '@growthplug-care/shared-types';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { RequirePermission } from '../common/decorators/require-permission.decorator';
import { DepartmentsService } from './departments.service';
import { CreateDepartmentDto, ListDepartmentsDto, UpdateDepartmentDto } from './dto/department.dto';

@Controller('departments')
export class DepartmentsController {
  constructor(private readonly departments: DepartmentsService) {}

  @Get()
  @RequirePermission('department', 'view')
  list(@CurrentUser() user: RequestUser, @Query() query: ListDepartmentsDto) {
    return this.departments.list(user, query);
  }

  @Post()
  @RequirePermission('department', 'create')
  create(@CurrentUser() user: RequestUser, @Body() dto: CreateDepartmentDto) {
    return this.departments.create(user, dto);
  }

  @Patch(':id')
  @RequirePermission('department', 'edit')
  update(@CurrentUser() user: RequestUser, @Param('id') id: string, @Body() dto: UpdateDepartmentDto) {
    return this.departments.update(user, id, dto);
  }

  @Delete(':id')
  @HttpCode(204)
  @RequirePermission('department', 'archive')
  async archive(@CurrentUser() user: RequestUser, @Param('id') id: string) {
    await this.departments.archive(user, id);
  }
}
