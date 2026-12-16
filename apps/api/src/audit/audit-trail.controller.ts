import { Controller, Get, Query } from '@nestjs/common';
import type { RequestUser } from '@growthplug-care/shared-types';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { AuditTrailService } from './audit-trail.service';
import { AuditTrailQueryDto } from './dto/audit-trail.dto';

/** The service checks the viewer may see the record itself, so no blanket permission is declared here. */
@Controller('audit-trail')
export class AuditTrailController {
  constructor(private readonly trail: AuditTrailService) {}

  @Get()
  forRecord(@CurrentUser() user: RequestUser, @Query() query: AuditTrailQueryDto) {
    return this.trail.forRecord(user, query.entityType, query.entityId);
  }
}
