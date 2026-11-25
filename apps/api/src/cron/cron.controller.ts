import { Controller, ForbiddenException, Headers, HttpCode, Post } from '@nestjs/common';
import { timingSafeEqual } from 'crypto';
import { ComplaintsSchedulerService } from '../complaints/complaints-scheduler.service';
import { ComplianceSchedulerService } from '../compliance/compliance-scheduler.service';
import { DocumentsSchedulerService } from '../documents/documents-scheduler.service';
import { Public } from '../common/decorators/public.decorator';

/** For platforms that trigger jobs over HTTP instead of keeping the process alive (Cloud Run, Render cron). */
@Controller('cron')
export class CronController {
  constructor(
    private readonly compliance: ComplianceSchedulerService,
    private readonly complaints: ComplaintsSchedulerService,
    private readonly documents: DocumentsSchedulerService,
  ) {}

  @Public()
  @Post('compliance-sweep')
  @HttpCode(200)
  sweep(@Headers('x-cron-secret') secret?: string) {
    const expected = process.env['CRON_SECRET'] ?? '';
    const given = Buffer.from(secret ?? '');
    const wanted = Buffer.from(expected);
    if (!expected || given.length !== wanted.length || !timingSafeEqual(given, wanted)) {
      throw new ForbiddenException();
    }
    return this.compliance.sweep();
  }

  @Public()
  @Post('complaint-sweep')
  @HttpCode(200)
  complaintSweep(@Headers('x-cron-secret') secret?: string) {
    const expected = process.env['CRON_SECRET'] ?? '';
    const given = Buffer.from(secret ?? '');
    const wanted = Buffer.from(expected);
    if (!expected || given.length !== wanted.length || !timingSafeEqual(given, wanted)) {
      throw new ForbiddenException();
    }
    return this.complaints.sweep();
  }

  @Public()
  @Post('document-sweep')
  @HttpCode(200)
  documentSweep(@Headers('x-cron-secret') secret?: string) {
    const expected = process.env['CRON_SECRET'] ?? '';
    const given = Buffer.from(secret ?? '');
    const wanted = Buffer.from(expected);
    if (!expected || given.length !== wanted.length || !timingSafeEqual(given, wanted)) {
      throw new ForbiddenException();
    }
    return this.documents.sweep();
  }
}
