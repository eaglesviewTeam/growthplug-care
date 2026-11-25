import { Module } from '@nestjs/common';
import { ActionsModule } from '../actions/actions.module';
import { AuditsModule } from '../audits/audits.module';
import { ComplaintsModule } from '../complaints/complaints.module';
import { ComplianceModule } from '../compliance/compliance.module';
import { IncidentsModule } from '../incidents/incidents.module';
import { RisksModule } from '../risks/risks.module';
import { SafeguardingModule } from '../safeguarding/safeguarding.module';
import { AssetsModule } from '../assets/assets.module';
import { BusinessModule } from '../business/business.module';
import { CareModule } from '../care/care.module';
import { CateringModule } from '../catering/catering.module';
import { ContinuityModule } from '../continuity/continuity.module';
import { HousekeepingModule } from '../housekeeping/housekeeping.module';
import { InsightsModule } from '../insights/insights.module';
import { MaintenanceModule } from '../maintenance/maintenance.module';
import { ProcurementModule } from '../procurement/procurement.module';
import { ResidentsModule } from '../residents/residents.module';
import { TransportModule } from '../transport/transport.module';
import { DashboardOperationsService } from './dashboard-operations.service';
import { DashboardPeopleService } from './dashboard-people.service';
import { GroupDashboardService } from './group-dashboard.service';
import { GroupInsightsService } from './group-insights.service';
import { DashboardController } from './dashboard.controller';
import { DashboardService } from './dashboard.service';

@Module({ imports: [ComplianceModule, AuditsModule, ActionsModule, IncidentsModule, SafeguardingModule, RisksModule, ComplaintsModule, AssetsModule, BusinessModule, CareModule, CateringModule, ContinuityModule, HousekeepingModule, InsightsModule, MaintenanceModule, ProcurementModule, ResidentsModule, TransportModule], controllers: [DashboardController], providers: [DashboardService, DashboardOperationsService, DashboardPeopleService, GroupDashboardService, GroupInsightsService], exports: [DashboardService] })
export class DashboardModule {}
