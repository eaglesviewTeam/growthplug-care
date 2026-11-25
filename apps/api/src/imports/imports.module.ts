import { Module } from '@nestjs/common';
import { DocumentsModule } from '../documents/documents.module';
import { ImportAttachmentsService } from './import-attachments.service';
import { ImportCommitService } from './import-commit.service';
import { ImportLookupsService } from './import-lookups.service';
import { ImportPreviewService } from './import-preview.service';
import { ImportRollbackService } from './import-rollback.service';
import { ImportValidationService } from './import-validation.service';
import { ImportsController } from './imports.controller';
import { ImportsService } from './imports.service';

@Module({
  imports: [DocumentsModule],
  controllers: [ImportsController],
  providers: [ImportsService, ImportValidationService, ImportCommitService, ImportLookupsService, ImportPreviewService, ImportRollbackService, ImportAttachmentsService],
})
export class ImportsModule {}
