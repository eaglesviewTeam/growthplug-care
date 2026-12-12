import { Body, Controller, Delete, Get, HttpCode, Param, Patch, Post, Query } from '@nestjs/common';
import type { RequestUser } from '@growthplug-care/shared-types';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { RequirePermission } from '../common/decorators/require-permission.decorator';
import { CareFormAssignmentsService } from './care-form-assignments.service';
import { CreateFormAssignmentDto, ListFormAssignmentsDto, UpdateFormAssignmentDto } from './dto/care-form-assignment.dto';

/** Which forms are filled in, about whom, and how often. Seeing them needs clinical:view; changing them needs clinical:assign. */
@Controller('care/form-assignments')
export class CareFormAssignmentsController {
  constructor(private readonly assignments: CareFormAssignmentsService) {}

  @Get()
  @RequirePermission('clinical', 'view')
  list(@CurrentUser() user: RequestUser, @Query() query: ListFormAssignmentsDto) {
    return this.assignments.list(user, query);
  }

  @Get(':id/history')
  @RequirePermission('clinical', 'view')
  history(@CurrentUser() user: RequestUser, @Param('id') id: string) {
    return this.assignments.history(user, id);
  }

  @Post()
  @RequirePermission('clinical', 'assign')
  create(@CurrentUser() user: RequestUser, @Body() dto: CreateFormAssignmentDto) {
    return this.assignments.create(user, dto);
  }

  @Patch(':id')
  @RequirePermission('clinical', 'assign')
  update(@CurrentUser() user: RequestUser, @Param('id') id: string, @Body() dto: UpdateFormAssignmentDto) {
    return this.assignments.update(user, id, dto);
  }

  @Delete(':id')
  @HttpCode(204)
  @RequirePermission('clinical', 'assign')
  remove(@CurrentUser() user: RequestUser, @Param('id') id: string) {
    return this.assignments.remove(user, id);
  }
}
