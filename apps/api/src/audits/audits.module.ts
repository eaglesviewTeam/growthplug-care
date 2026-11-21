import { Module } from '@nestjs/common';
import { ActionsModule } from '../actions/actions.module';
import { AuditTemplatesService } from './audit-templates.service';
import { AuditsController } from './audits.controller';
import { AuditsService } from './audits.service';

@Module({ imports: [ActionsModule], controllers: [AuditsController], providers: [AuditsService, AuditTemplatesService], exports: [AuditsService] })
export class AuditsModule {}
