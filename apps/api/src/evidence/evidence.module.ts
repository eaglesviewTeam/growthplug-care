import { Global, Module } from '@nestjs/common';
import { EvidenceAttachmentsController } from './evidence-attachments.controller';
import { EvidenceAttachmentsService } from './evidence-attachments.service';
import { EvidenceController } from './evidence.controller';
import { EvidenceRegisterController } from './evidence-register.controller';
import { EvidenceRegisterService } from './evidence-register.service';
import { EvidenceService } from './evidence.service';

@Global()
@Module({
  controllers: [EvidenceAttachmentsController, EvidenceRegisterController, EvidenceController],
  providers: [EvidenceService, EvidenceRegisterService, EvidenceAttachmentsService],
  exports: [EvidenceService, EvidenceRegisterService, EvidenceAttachmentsService],
})
export class EvidenceModule {}
