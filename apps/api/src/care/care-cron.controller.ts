import { Controller, ForbiddenException, Headers, HttpCode, Post } from '@nestjs/common';
import { timingSafeEqual } from 'crypto';
import { Public } from '../common/decorators/public.decorator';
import { CareMedicationSweepService } from './care-medication-sweep.service';
import { CareSchedulerService } from './care-scheduler.service';

/** For platforms that trigger jobs over HTTP: the same shared secret as the compliance sweep. */
@Controller('cron')
export class CareCronController {
  constructor(
    private readonly scheduler: CareSchedulerService,
    private readonly medication: CareMedicationSweepService,
  ) {}

  private check(secret?: string): void {
    const expected = Buffer.from(process.env['CRON_SECRET'] ?? '');
    const given = Buffer.from(secret ?? '');
    if (!expected.length || given.length !== expected.length || !timingSafeEqual(given, expected)) throw new ForbiddenException();
  }

  @Public()
  @Post('care-sweep')
  @HttpCode(200)
  sweep(@Headers('x-cron-secret') secret?: string) {
    this.check(secret);
    return this.scheduler.sweep();
  }

  @Public()
  @Post('medication-sweep')
  @HttpCode(200)
  async medicationSweep(@Headers('x-cron-secret') secret?: string) {
    this.check(secret);
    return { raised: await this.medication.sweep() };
  }
}
