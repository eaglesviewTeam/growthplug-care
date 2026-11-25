import { Body, Controller, Get, HttpCode, Param, Patch, Post, Put, Query } from '@nestjs/common';
import type { RequestUser } from '@growthplug-care/shared-types';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { RequirePermission } from '../common/decorators/require-permission.decorator';
import { PaginationOptionsDto } from '../common/dto/pagination.dto';
import { AddCommentDto } from '../tasks/dto/task.dto';
import { AssignLeadDto, ListSafeguardingDto, RaiseConcernDto, TransitionDto, UpdateConcernDto, UpdateReferralDto } from './dto/safeguarding.dto';
import { SafeguardingService } from './safeguarding.service';

/** Every route except raising a concern needs safeguarding:view, then the service checks the specific home. */
@Controller('safeguarding')
export class SafeguardingController {
  constructor(private readonly safeguarding: SafeguardingService) {}

  @Get()
  @RequirePermission('safeguarding', 'view')
  list(@CurrentUser() user: RequestUser, @Query() query: ListSafeguardingDto) {
    return this.safeguarding.list(user, query);
  }

  // Declared before ":id" so "stats" is never read as a case id.
  @Get('stats')
  @RequirePermission('safeguarding', 'view')
  stats(@CurrentUser() user: RequestUser) {
    return this.safeguarding.statsForUser(user);
  }

  @Post()
  @RequirePermission('safeguarding', 'create')
  raise(@CurrentUser() user: RequestUser, @Body() dto: RaiseConcernDto) {
    return this.safeguarding.raise(user, dto);
  }

  @Get(':id')
  @RequirePermission('safeguarding', 'view')
  get(@CurrentUser() user: RequestUser, @Param('id') id: string) {
    return this.safeguarding.get(user, id);
  }

  @Patch(':id')
  @RequirePermission('safeguarding', 'edit')
  update(@CurrentUser() user: RequestUser, @Param('id') id: string, @Body() dto: UpdateConcernDto) {
    return this.safeguarding.update(user, id, dto);
  }

  // Closing needs safeguarding:close, which the service checks against the case's home.
  @Post(':id/transition')
  @HttpCode(200)
  @RequirePermission('safeguarding', 'view')
  transition(@CurrentUser() user: RequestUser, @Param('id') id: string, @Body() dto: TransitionDto) {
    return this.safeguarding.transition(user, id, dto);
  }

  @Put(':id/lead')
  @RequirePermission('safeguarding', 'assign')
  assignLead(@CurrentUser() user: RequestUser, @Param('id') id: string, @Body() dto: AssignLeadDto) {
    return this.safeguarding.assignLead(user, id, dto);
  }

  @Put(':id/referral')
  @RequirePermission('safeguarding', 'edit')
  updateReferral(@CurrentUser() user: RequestUser, @Param('id') id: string, @Body() dto: UpdateReferralDto) {
    return this.safeguarding.updateReferral(user, id, dto);
  }

  @Get(':id/access-history')
  @RequirePermission('safeguarding', 'view')
  accessHistory(@CurrentUser() user: RequestUser, @Param('id') id: string, @Query() query: PaginationOptionsDto) {
    return this.safeguarding.accessHistory(user, id, query);
  }

  @Get(':id/activity')
  @RequirePermission('safeguarding', 'view')
  conversation(@CurrentUser() user: RequestUser, @Param('id') id: string) {
    return this.safeguarding.conversation(user, id);
  }

  @Post(':id/activity')
  @RequirePermission('safeguarding', 'view')
  addComment(@CurrentUser() user: RequestUser, @Param('id') id: string, @Body() dto: AddCommentDto) {
    return this.safeguarding.addComment(user, id, dto.body);
  }
}
