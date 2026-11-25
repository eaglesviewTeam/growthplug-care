import { Module } from '@nestjs/common';
import { ComplaintsModule } from '../complaints/complaints.module';
import { ComplianceModule } from '../compliance/compliance.module';
import { DocumentsModule } from '../documents/documents.module';
import { CronController } from './cron.controller';

@Module({ imports: [ComplianceModule, ComplaintsModule, DocumentsModule], controllers: [CronController] })
export class CronModule {}
