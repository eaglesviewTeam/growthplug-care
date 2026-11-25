import { Module } from '@nestjs/common';
import { ComplaintsModule } from '../complaints/complaints.module';
import { ComplianceModule } from '../compliance/compliance.module';
import { CronController } from './cron.controller';

@Module({ imports: [ComplianceModule, ComplaintsModule], controllers: [CronController] })
export class CronModule {}
