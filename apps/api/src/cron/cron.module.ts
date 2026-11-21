import { Module } from '@nestjs/common';
import { ComplianceModule } from '../compliance/compliance.module';
import { CronController } from './cron.controller';

@Module({ imports: [ComplianceModule], controllers: [CronController] })
export class CronModule {}
