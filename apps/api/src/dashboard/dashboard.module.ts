import { Module } from '@nestjs/common';
import { ActionsModule } from '../actions/actions.module';
import { AuditsModule } from '../audits/audits.module';
import { ComplianceModule } from '../compliance/compliance.module';
import { DashboardController } from './dashboard.controller';
import { DashboardService } from './dashboard.service';

@Module({ imports: [ComplianceModule, AuditsModule, ActionsModule], controllers: [DashboardController], providers: [DashboardService] })
export class DashboardModule {}
