import { Body, Controller, Get, Param, Patch, Post, Query } from '@nestjs/common';
import type { RequestUser } from '@growthplug-care/shared-types';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { RequirePermission } from '../common/decorators/require-permission.decorator';
import { AddCommentDto, AssignTaskDto, CreateTaskDto, ListTasksDto, UpdateTaskStatusDto } from './dto/task.dto';
import { TasksService } from './tasks.service';

@Controller('tasks')
export class TasksController {
  constructor(private readonly tasks: TasksService) {}

  @Get()
  @RequirePermission('task', 'view')
  list(@CurrentUser() user: RequestUser, @Query() query: ListTasksDto) {
    return this.tasks.list(user, query);
  }

  @Post()
  @RequirePermission('task', 'create')
  create(@CurrentUser() user: RequestUser, @Body() dto: CreateTaskDto) {
    return this.tasks.create(user, dto);
  }

  @Patch(':id/status')
  @RequirePermission('task', 'edit')
  updateStatus(@CurrentUser() user: RequestUser, @Param('id') id: string, @Body() dto: UpdateTaskStatusDto) {
    return this.tasks.updateStatus(user, id, dto);
  }

  @Post(':id/assign')
  @RequirePermission('task', 'assign')
  assign(@CurrentUser() user: RequestUser, @Param('id') id: string, @Body() dto: AssignTaskDto) {
    return this.tasks.assign(user, id, dto);
  }

  @Get(':id/activity')
  @RequirePermission('task', 'view')
  comments(@CurrentUser() user: RequestUser, @Param('id') id: string) {
    return this.tasks.comments(user, id);
  }

  @Post(':id/activity')
  @RequirePermission('task', 'view')
  addComment(@CurrentUser() user: RequestUser, @Param('id') id: string, @Body() dto: AddCommentDto) {
    return this.tasks.addComment(user, id, dto.body);
  }
}
