import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { APP_GUARD } from '@nestjs/core';
import { EventEmitterModule } from '@nestjs/event-emitter';
import { ScheduleModule } from '@nestjs/schedule';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';
import { AccessModule } from './access/access.module';
import { ActionsModule } from './actions/actions.module';
import { ActivityModule } from './activity/activity.module';
import { AuditModule } from './audit/audit.module';
import { AuditsModule } from './audits/audits.module';
import { IncidentsModule } from './incidents/incidents.module';
import { SafeguardingModule } from './safeguarding/safeguarding.module';
import { RisksModule } from './risks/risks.module';
import { ComplaintsModule } from './complaints/complaints.module';
import { ComplimentsModule } from './compliments/compliments.module';
import { LessonsLearnedModule } from './lessons-learned/lessons-learned.module';
import { DocumentsModule } from './documents/documents.module';
import { WorkforceModule } from './workforce/workforce.module';
import { ReportsModule } from './reports/reports.module';
import { AssistantModule } from './assistant/assistant.module';
import { ImportsModule } from './imports/imports.module';
import { ResidentsModule } from './residents/residents.module';
import { CareModule } from './care/care.module';
import { RotaModule } from './rota/rota.module';
import { AssetsModule } from './assets/assets.module';
import { MaintenanceModule } from './maintenance/maintenance.module';
import { HousekeepingModule } from './housekeeping/housekeeping.module';
import { CateringModule } from './catering/catering.module';
import { ProcurementModule } from './procurement/procurement.module';
import { ContinuityModule } from './continuity/continuity.module';
import { TransportModule } from './transport/transport.module';
import { BusinessModule } from './business/business.module';
import { InsightsModule } from './insights/insights.module';
import { GeminiAiModule } from './ai/ai.module';
import { IntelligenceModule } from './intelligence/intelligence.module';
import { AuthModule } from './auth/auth.module';
import { CareHomesModule } from './care-homes/care-homes.module';
import { appConfig, validateEnv } from './common/config/app.config';
import { AccountScopeGuard } from './common/guards/account-scope.guard';
import { JwtAuthGuard } from './common/guards/jwt-auth.guard';
import { PermissionsGuard } from './common/guards/permissions.guard';
import { ComplianceModule } from './compliance/compliance.module';
import { CronModule } from './cron/cron.module';
import { DashboardModule } from './dashboard/dashboard.module';
import { DatabaseModule } from './database/database.module';
import { DepartmentsModule } from './departments/departments.module';
import { EvidenceModule } from './evidence/evidence.module';
import { HealthController } from './health.controller';
import { MailModule } from './mail/mail.module';
import { NotificationsModule } from './notifications/notifications.module';
import { OrganisationsModule } from './organisations/organisations.module';
import { PlatformContentModule } from './platform-content/platform-content.module';
import { PlatformModule } from './platform/platform.module';
import { ProductGuideModule } from './product-guide/product-guide.module';
import { SearchModule } from './search/search.module';
import { ReferenceModule } from './reference/reference.module';
import { RegionsModule } from './regions/regions.module';
import { RolesModule } from './roles/roles.module';
import { StorageModule } from './storage/storage.module';
import { TasksModule } from './tasks/tasks.module';
import { UsersModule } from './users/users.module';

@Module({
  controllers: [HealthController],
  imports: [
    ConfigModule.forRoot({ isGlobal: true, load: [appConfig], validate: validateEnv }),
    EventEmitterModule.forRoot(),
    ScheduleModule.forRoot(),
    ThrottlerModule.forRoot([{ ttl: 60_000, limit: 300 }]),
    DatabaseModule,
    AccessModule,
    AuditModule,
    ReferenceModule,
    MailModule,
    StorageModule,
    ActivityModule,
    NotificationsModule,
    AuthModule,
    OrganisationsModule,
    PlatformModule,
    PlatformContentModule,
    ProductGuideModule,
    SearchModule,
    RegionsModule,
    CareHomesModule,
    DepartmentsModule,
    RolesModule,
    UsersModule,
    TasksModule,
    EvidenceModule,
    ActionsModule,
    ComplianceModule,
    AuditsModule,
    IncidentsModule,
    SafeguardingModule,
    RisksModule,
    ComplaintsModule,
    ComplimentsModule,
    LessonsLearnedModule,
    DocumentsModule,
    WorkforceModule,
    ReportsModule,
    AssistantModule,
    ImportsModule,
    ResidentsModule,
    CareModule,
    RotaModule,
    AssetsModule,
    MaintenanceModule,
    HousekeepingModule,
    CateringModule,
    ProcurementModule,
    ContinuityModule,
    TransportModule,
    BusinessModule,
    InsightsModule,
    GeminiAiModule,
    IntelligenceModule,
    DashboardModule,
    CronModule,
  ],
  providers: [
    // Order matters: authenticate, then check the account type, then the permission.
    { provide: APP_GUARD, useClass: ThrottlerGuard },
    { provide: APP_GUARD, useClass: JwtAuthGuard },
    { provide: APP_GUARD, useClass: AccountScopeGuard },
    { provide: APP_GUARD, useClass: PermissionsGuard },
  ],
})
export class AppModule {}
