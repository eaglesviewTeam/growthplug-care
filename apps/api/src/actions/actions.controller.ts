import { Body, Controller, Get, HttpCode, Param, Patch, Post, Query } from '@nestjs/common';
import type { RequestUser } from '@growthplug-care/shared-types';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { RequirePermission } from '../common/decorators/require-permission.decorator';
import { AddCommentDto } from '../tasks/dto/task.dto';
import { ActionsService } from './actions.service';
import {
  AssignActionDto,
  CancelActionDto,
  CloseActionDto,
  CreateActionDto,
  ListActionsDto,
  ProgressUpdateDto,
  RejectActionDto,
  ReopenActionDto,
  SubmitActionDto,
  UpdateActionDto,
  VerifyActionDto,
} from './dto/action.dto';

/**
 * Reading is open to anyone signed in: the service shows each person the actions they own or
 * manage, plus every action in the homes where they hold "view". Each change checks its own permission.
 */
@Controller('actions')
export class ActionsController {
  constructor(private readonly actions: ActionsService) {}

  @Get()
  list(@CurrentUser() user: RequestUser, @Query() query: ListActionsDto) {
    return this.actions.list(user, query);
  }

  @Post()
  @RequirePermission('correctiveAction', 'create')
  create(@CurrentUser() user: RequestUser, @Body() dto: CreateActionDto) {
    return this.actions.create(user, dto);
  }

  @Get(':id')
  get(@CurrentUser() user: RequestUser, @Param('id') id: string) {
    return this.actions.get(user, id);
  }

  @Patch(':id')
  @RequirePermission('correctiveAction', 'edit')
  update(@CurrentUser() user: RequestUser, @Param('id') id: string, @Body() dto: UpdateActionDto) {
    return this.actions.update(user, id, dto);
  }

  @Post(':id/assign')
  @HttpCode(200)
  @RequirePermission('correctiveAction', 'assign')
  assign(@CurrentUser() user: RequestUser, @Param('id') id: string, @Body() dto: AssignActionDto) {
    return this.actions.assign(user, id, dto);
  }

  @Post(':id/progress')
  @HttpCode(200)
  @RequirePermission('correctiveAction', 'submit')
  progress(@CurrentUser() user: RequestUser, @Param('id') id: string, @Body() dto: ProgressUpdateDto) {
    return this.actions.recordProgress(user, id, dto);
  }

  @Post(':id/submit')
  @HttpCode(200)
  @RequirePermission('correctiveAction', 'submit')
  submit(@CurrentUser() user: RequestUser, @Param('id') id: string, @Body() dto: SubmitActionDto) {
    return this.actions.submit(user, id, dto);
  }

  @Post(':id/verify')
  @HttpCode(200)
  @RequirePermission('correctiveAction', 'verify')
  verify(@CurrentUser() user: RequestUser, @Param('id') id: string, @Body() dto: VerifyActionDto) {
    return this.actions.verify(user, id, dto);
  }

  @Post(':id/reject')
  @HttpCode(200)
  @RequirePermission('correctiveAction', 'verify')
  reject(@CurrentUser() user: RequestUser, @Param('id') id: string, @Body() dto: RejectActionDto) {
    return this.actions.reject(user, id, dto);
  }

  @Post(':id/close')
  @HttpCode(200)
  @RequirePermission('correctiveAction', 'close')
  close(@CurrentUser() user: RequestUser, @Param('id') id: string, @Body() dto: CloseActionDto) {
    return this.actions.close(user, id, dto);
  }

  @Post(':id/reopen')
  @HttpCode(200)
  @RequirePermission('correctiveAction', 'close')
  reopen(@CurrentUser() user: RequestUser, @Param('id') id: string, @Body() dto: ReopenActionDto) {
    return this.actions.reopen(user, id, dto);
  }

  @Post(':id/cancel')
  @HttpCode(200)
  @RequirePermission('correctiveAction', 'edit')
  cancel(@CurrentUser() user: RequestUser, @Param('id') id: string, @Body() dto: CancelActionDto) {
    return this.actions.cancel(user, id, dto);
  }

  @Get(':id/activity')
  activity(@CurrentUser() user: RequestUser, @Param('id') id: string) {
    return this.actions.comments(user, id);
  }

  @Post(':id/activity')
  addComment(@CurrentUser() user: RequestUser, @Param('id') id: string, @Body() dto: AddCommentDto) {
    return this.actions.addComment(user, id, dto.body);
  }
}
