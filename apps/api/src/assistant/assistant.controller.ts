import { Body, Controller, Get, HttpCode, Post, Query } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import type { RequestUser } from '@growthplug-care/shared-types';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { RequirePermission } from '../common/decorators/require-permission.decorator';
import { AssistantService } from './assistant.service';
import { QUESTIONS_PER_MINUTE } from './constants/assistant.constants';
import { AskAssistantDto, ListAssistantHistoryDto } from './dto/assistant.dto';

@Controller('assistant')
export class AssistantController {
  constructor(private readonly assistant: AssistantService) {}

  @Get('capabilities')
  @RequirePermission('assistant', 'view')
  capabilities(@CurrentUser() user: RequestUser) {
    return this.assistant.capabilities(user);
  }

  @Get('history')
  @RequirePermission('assistant', 'view')
  history(@CurrentUser() user: RequestUser, @Query() query: ListAssistantHistoryDto) {
    return this.assistant.history(user, query);
  }

  @Post('ask')
  @HttpCode(200)
  @Throttle({ default: { limit: QUESTIONS_PER_MINUTE, ttl: 60_000 } })
  @RequirePermission('assistant', 'view')
  ask(@CurrentUser() user: RequestUser, @Body() dto: AskAssistantDto) {
    return this.assistant.ask(user, dto);
  }
}
