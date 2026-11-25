import { Injectable } from '@nestjs/common';
import type { OperationsDashboard, PermissionKey, RequestUser } from '@growthplug-care/shared-types';
import { AccessService } from '../access/access.service';
import { AssetsService } from '../assets/assets.service';
import { BusinessService } from '../business/business.service';
import { CareService } from '../care/care.service';
import { CateringService } from '../catering/catering.service';
import { ContinuityService } from '../continuity/continuity.service';
import { HousekeepingService } from '../housekeeping/housekeeping.service';
import { InsightsService } from '../insights/insights.service';
import { MaintenanceService } from '../maintenance/maintenance.service';
import { ProcurementService } from '../procurement/procurement.service';
import { ResidentsService } from '../residents/residents.service';
import { TransportService } from '../transport/transport.service';

/** Counts from the operations modules, each included only when the user may see that module. */
@Injectable()
export class DashboardOperationsService {
  constructor(
    private readonly access: AccessService,
    private readonly residents: ResidentsService,
    private readonly care: CareService,
    private readonly assets: AssetsService,
    private readonly maintenance: MaintenanceService,
    private readonly housekeeping: HousekeepingService,
    private readonly catering: CateringService,
    private readonly procurement: ProcurementService,
    private readonly continuity: ContinuityService,
    private readonly transport: TransportService,
    private readonly business: BusinessService,
    private readonly insights: InsightsService,
  ) {}

  async summary(user: RequestUser, homeIds: string[]): Promise<OperationsDashboard> {
    const canSee = (key: PermissionKey) => user.access.organisation.includes(key) || this.access.scope(user, key).homeIds.length > 0;
    const when = <T>(key: PermissionKey, load: () => Promise<T>): Promise<T | null> => (canSee(key) ? load() : Promise.resolve(null));
    const [residents, care, assets, maintenance, housekeeping, catering, procurement, continuity, transport, business, insights] = await Promise.all([
      when('resident:view', () => this.residents.stats(user, homeIds)),
      when('clinical:view', () => this.care.stats(user, homeIds)),
      when('asset:view', () => this.assets.stats(user, homeIds)),
      when('maintenance:view', () => this.maintenance.stats(user, homeIds)),
      when('housekeeping:view', () => this.housekeeping.stats(user, homeIds)),
      when('catering:view', () => this.catering.stats(user, homeIds)),
      when('procurement:view', () => this.procurement.stats(user, homeIds)),
      when('continuity:view', () => this.continuity.stats(user, homeIds)),
      when('transport:view', () => this.transport.stats(user, homeIds)),
      when('business:view', () => this.business.stats(user, homeIds)),
      when('insight:view', () => this.insights.stats(user, homeIds)),
    ]);
    return { residents, care, assets, maintenance, housekeeping, catering, procurement, continuity, transport, business, insights };
  }
}
