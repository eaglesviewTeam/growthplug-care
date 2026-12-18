import { Body, Controller, HttpCode, Post } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { RequirePermission } from '../common/decorators/require-permission.decorator';
import { AiDraftService } from './ai-draft.service';
import { AI_DRAFTS_PER_MINUTE } from './constants/ai-draft.constants';
import { AiDraftDto } from './dto/ai-draft.dto';

@Controller('ai')
export class AiDraftController {
  constructor(private readonly drafts: AiDraftService) {}

  /** Wording for the text fields of actions, care plans, notes, handovers, feedback replies and lessons. Nothing is saved: the manager reads it and keeps what they want. */
  @Post('draft')
  @HttpCode(200)
  @Throttle({ default: { limit: AI_DRAFTS_PER_MINUTE, ttl: 60_000 } })
  @RequirePermission('assistant', 'view')
  draft(@Body() dto: AiDraftDto) {
    return this.drafts.draft(dto);
  }
}
