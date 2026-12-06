import { Body, Controller, Get, HttpCode, Post } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import type { RequestUser } from '@growthplug-care/shared-types';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { RequirePermission } from '../common/decorators/require-permission.decorator';
import { CareNotesService } from './care-notes.service';
import { CARE_NOTE_REWRITES_PER_MINUTE } from './constants/care-note.constants';
import { RewriteCareNoteDto } from './dto/care-note.dto';

@Controller('care/notes')
export class CareNotesController {
  constructor(private readonly notes: CareNotesService) {}

  @Get('assistant')
  @RequirePermission('clinical', 'create')
  status() {
    return this.notes.status();
  }

  @Post('rewrite')
  @HttpCode(200)
  @Throttle({ default: { limit: CARE_NOTE_REWRITES_PER_MINUTE, ttl: 60_000 } })
  @RequirePermission('clinical', 'create')
  rewrite(@CurrentUser() user: RequestUser, @Body() dto: RewriteCareNoteDto) {
    return this.notes.rewrite(user, dto);
  }
}
