import { Global, Module } from '@nestjs/common';
import { AuditController } from './audit.controller';
import { AuditTrailController } from './audit-trail.controller';
import { AuditTrailService } from './audit-trail.service';
import { AuditService } from './audit.service';

@Global()
@Module({ controllers: [AuditController, AuditTrailController], providers: [AuditService, AuditTrailService], exports: [AuditService, AuditTrailService] })
export class AuditModule {}
