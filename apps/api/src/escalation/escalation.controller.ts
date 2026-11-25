import { Body, Controller, Delete, Get, Headers, HttpCode, Param, Patch, Post, Query, ForbiddenException } from '@nestjs/common';
import { timingSafeEqual } from 'crypto';
import type { RequestUser } from '@growthplug-care/shared-types';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { Public } from '../common/decorators/public.decorator';
import { RequirePermission } from '../common/decorators/require-permission.decorator';
import { CreateEscalationRuleDto, ListEscalationRulesDto, UpdateEscalationRuleDto } from './dto/escalation-rule.dto';
import { EscalationRulesService } from './escalation-rules.service';
import { EscalationSweepService } from './escalation-sweep.service';

@Controller('notification-settings/escalation-rules')
export class EscalationRulesController {
  constructor(private readonly rules: EscalationRulesService) {}

  @Get()
  @RequirePermission('organisation', 'configure', 'organisation')
  list(@CurrentUser() user: RequestUser, @Query() query: ListEscalationRulesDto) {
    return this.rules.list(user, query);
  }

  @Post()
  @RequirePermission('organisation', 'configure', 'organisation')
  create(@CurrentUser() user: RequestUser, @Body() dto: CreateEscalationRuleDto) {
    return this.rules.create(user, dto);
  }

  @Patch(':id')
  @RequirePermission('organisation', 'configure', 'organisation')
  update(@CurrentUser() user: RequestUser, @Param('id') id: string, @Body() dto: UpdateEscalationRuleDto) {
    return this.rules.update(user, id, dto);
  }

  @Delete(':id')
  @HttpCode(204)
  @RequirePermission('organisation', 'configure', 'organisation')
  async remove(@CurrentUser() user: RequestUser, @Param('id') id: string) {
    await this.rules.remove(user, id);
  }
}

/** For platforms that trigger jobs over HTTP instead of keeping the process alive (Cloud Run, Render cron). */
@Controller('cron')
export class EscalationCronController {
  constructor(private readonly sweepService: EscalationSweepService) {}

  @Public()
  @Post('escalation-sweep')
  @HttpCode(200)
  sweep(@Headers('x-cron-secret') secret?: string) {
    const expected = process.env['CRON_SECRET'] ?? '';
    const given = Buffer.from(secret ?? '');
    const wanted = Buffer.from(expected);
    if (!expected || given.length !== wanted.length || !timingSafeEqual(given, wanted)) throw new ForbiddenException();
    return this.sweepService.sweep();
  }
}
