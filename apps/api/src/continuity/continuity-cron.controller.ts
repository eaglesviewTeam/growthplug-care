import { Controller, ForbiddenException, Headers, HttpCode, Post } from '@nestjs/common';
import { timingSafeEqual } from 'crypto';
import { Public } from '../common/decorators/public.decorator';
import { ContinuitySchedulerService } from './continuity-scheduler.service';

/** For platforms that trigger jobs over HTTP instead of keeping the process alive. Same secret as the other sweeps. */
@Controller('cron')
export class ContinuityCronController {
  constructor(private readonly scheduler: ContinuitySchedulerService) {}

  @Public()
  @Post('continuity-sweep')
  @HttpCode(200)
  sweep(@Headers('x-cron-secret') secret?: string) {
    const expected = process.env['CRON_SECRET'] ?? '';
    const given = Buffer.from(secret ?? '');
    const wanted = Buffer.from(expected);
    if (!expected || given.length !== wanted.length || !timingSafeEqual(given, wanted)) throw new ForbiddenException();
    return this.scheduler.sweep();
  }
}
