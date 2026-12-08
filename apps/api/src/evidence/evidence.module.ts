import { Global, Module } from '@nestjs/common';
import { EvidenceController } from './evidence.controller';
import { EvidenceRegisterController } from './evidence-register.controller';
import { EvidenceRegisterService } from './evidence-register.service';
import { EvidenceService } from './evidence.service';

@Global()
@Module({ controllers: [EvidenceRegisterController, EvidenceController], providers: [EvidenceService, EvidenceRegisterService], exports: [EvidenceService, EvidenceRegisterService] })
export class EvidenceModule {}
