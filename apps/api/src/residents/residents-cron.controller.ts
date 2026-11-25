import { Controller, ForbiddenException, Headers, HttpCode, Post } from '@nestjs/common';
import { timingSafeEqual } from 'crypto';
import { Public } from '../common/decorators/public.decorator';
import { ResidentsSchedulerService } from './residents-scheduler.service';

/** Lets a hosted scheduler trigger the daily sweep when the process sleeps between requests. */
@Controller('cron')
export class ResidentsCronController {
  constructor(private readonly scheduler: ResidentsSchedulerService) {}

  // Public because the caller is a scheduler, not a person; the shared secret is the authentication.
  @Public()
  @Post('resident-sweep')
  @HttpCode(200)
  sweep(@Headers('x-cron-secret') secret?: string) {
    const expected = process.env['CRON_SECRET'] ?? '';
    const given = Buffer.from(secret ?? '');
    const wanted = Buffer.from(expected);
    if (!expected || given.length !== wanted.length || !timingSafeEqual(given, wanted)) throw new ForbiddenException();
    return this.scheduler.sweep();
  }
}
