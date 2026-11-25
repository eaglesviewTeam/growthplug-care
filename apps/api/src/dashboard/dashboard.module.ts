import { Module } from '@nestjs/common';
import { ActionsModule } from '../actions/actions.module';
import { AuditsModule } from '../audits/audits.module';
import { ComplaintsModule } from '../complaints/complaints.module';
import { ComplianceModule } from '../compliance/compliance.module';
import { IncidentsModule } from '../incidents/incidents.module';
import { RisksModule } from '../risks/risks.module';
import { SafeguardingModule } from '../safeguarding/safeguarding.module';
import { DashboardController } from './dashboard.controller';
import { DashboardService } from './dashboard.service';

@Module({ imports: [ComplianceModule, AuditsModule, ActionsModule, IncidentsModule, SafeguardingModule, RisksModule, ComplaintsModule], controllers: [DashboardController], providers: [DashboardService] })
export class DashboardModule {}
