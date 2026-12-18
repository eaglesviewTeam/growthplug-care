import { Module } from '@nestjs/common';
import { DocumentAcknowledgementsService } from './document-acknowledgements.service';
import { DocumentCategoriesService } from './document-categories.service';
import { DocumentQuizService } from './document-quiz.service';
import { DocumentFilesService } from './document-files.service';
import { DocumentVersionsService } from './document-versions.service';
import { DocumentsController } from './documents.controller';
import { DocumentsSchedulerService } from './documents-scheduler.service';
import { DocumentsService } from './documents.service';

@Module({
  controllers: [DocumentsController],
  providers: [DocumentsService, DocumentVersionsService, DocumentCategoriesService, DocumentAcknowledgementsService, DocumentQuizService, DocumentFilesService, DocumentsSchedulerService],
  exports: [DocumentsService, DocumentsSchedulerService, DocumentFilesService],
})
export class DocumentsModule {}
