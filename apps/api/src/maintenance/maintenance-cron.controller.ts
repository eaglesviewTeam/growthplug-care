import { Controller, ForbiddenException, Headers, HttpCode, Post } from '@nestjs/common';
import { timingSafeEqual } from 'crypto';
import { Public } from '../common/decorators/public.decorator';
import { MaintenanceSweepService } from './maintenance-sweep.service';

/** For platforms that trigger jobs over HTTP: the same shared secret as the other sweeps. */
@Controller('cron')
export class MaintenanceCronController {
  constructor(private readonly sweepService: MaintenanceSweepService) {}

  @Public()
  @Post('maintenance-sweep')
  @HttpCode(200)
  sweep(@Headers('x-cron-secret') secret?: string) {
    const expected = Buffer.from(process.env['CRON_SECRET'] ?? '');
    const given = Buffer.from(secret ?? '');
    if (!expected.length || given.length !== expected.length || !timingSafeEqual(given, expected)) throw new ForbiddenException();
    return this.sweepService.sweep();
  }
}
