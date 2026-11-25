import { Injectable } from '@nestjs/common';
import { PrismaService } from '@growthplug-care/db';
import { fromPence, type ProcurementStats, type RequestUser } from '@growthplug-care/shared-types';
import { AccessService } from '../access/access.service';
import type { ReceivedValue } from './interfaces/procurement.interface';
import { AWAITING_DELIVERY_STATUSES, OPEN_ORDER_STATUSES } from './constants/procurement.constants';
import { ProcurementApproversService } from './procurement-approvers.service';
import { ProcurementSpendService } from './procurement-spend.service';

/** Counts for the dashboard and the procurement overview, limited to the homes a person may see. */
@Injectable()
export class ProcurementService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly access: AccessService,
    private readonly spend: ProcurementSpendService,
    private readonly approvers: ProcurementApproversService,
  ) {}

  async stats(user: RequestUser, homeIds: string[]): Promise<ProcurementStats> {
    const viewable = this.within(this.access.scope(user, 'procurement:view'), homeIds);
    const approvable = this.within(this.access.scope(user, 'procurement:approve'), homeIds);
    const today = new Date(new Date().setUTCHours(0, 0, 0, 0));
    const monthStart = new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), 1));
    const organisationId = user.organisationId;
    const approvalFilter = approvable.length ? await this.approvers.approvalWhere(organisationId, user.id) : { id: 'none' };
    const [pendingApprovals, openOrders, overdueDeliveries, received] = await Promise.all([
      approvable.length ? this.prisma.purchaseRequest.count({ where: { organisationId, status: 'SUBMITTED', careHomeId: { in: approvable }, requestedById: { not: user.id }, ...approvalFilter } }) : 0,
      viewable.length ? this.prisma.purchaseOrder.count({ where: { organisationId, careHomeId: { in: viewable }, status: { in: [...OPEN_ORDER_STATUSES] as never[] } } }) : 0,
      viewable.length ? this.prisma.purchaseOrder.count({ where: { organisationId, careHomeId: { in: viewable }, status: { in: [...AWAITING_DELIVERY_STATUSES] as never[] }, expectedAt: { lt: today } } }) : 0,
      viewable.length ? this.spend.receivedValues(organisationId, { careHomeIds: viewable, from: monthStart }) : Promise.resolve([] as ReceivedValue[]),
    ]);
    return { pendingApprovals, openOrders, overdueDeliveries, spendThisMonth: fromPence(received.reduce((sum, value) => sum + value.pence, 0)) };
  }

  /** Homes from the request that fall inside what the permission covers. */
  private within(scope: { all: boolean; homeIds: string[] }, homeIds: string[]): string[] {
    return scope.all ? homeIds : homeIds.filter((id) => scope.homeIds.includes(id));
  }
}
