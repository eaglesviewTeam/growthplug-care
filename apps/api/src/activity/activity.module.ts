import { Global, Module } from '@nestjs/common';
import { ActivityService } from './activity.service';
import { ComplianceTrailService } from './compliance-trail.service';

@Global()
@Module({ providers: [ActivityService, ComplianceTrailService], exports: [ActivityService, ComplianceTrailService] })
export class ActivityModule {}
