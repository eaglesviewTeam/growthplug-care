import { Injectable } from '@nestjs/common';
import { PrismaService } from '@growthplug-care/db';
import { fromPence, lineTotalPence, type ProcurementSpend, type RequestUser } from '@growthplug-care/shared-types';
import { AccessService } from '../access/access.service';
import { UNCATEGORISED } from './constants/procurement.constants';
import { SpendQueryDto } from './dto/procurement.dto';
import type { ReceivedValue } from './interfaces/procurement.interface';
import { quantityOf } from './helpers/procurement.mapper';

export interface ReceivedValueFilter {
  /** Null means every home in the organisation. */
  careHomeIds: string[] | null;
  from?: Date;
  /** Exclusive. */
  to?: Date;
  category?: string;
}

const monthKey = (date: Date) => `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, '0')}`;

/** Spend is the value of goods actually received, not what was ordered or estimated. */
@Injectable()
export class ProcurementSpendService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly access: AccessService,
  ) {}

  async spend(user: RequestUser, query: SpendQueryDto): Promise<ProcurementSpend> {
    const from = query.from ? new Date(query.from) : this.monthsAgo(11);
    const to = query.to ? new Date(new Date(query.to).getTime() + 86_400_000) : undefined;
    const careHomeIds = this.homesFor(user, query.careHomeId);
    if (careHomeIds && !careHomeIds.length) return { totalSpend: 0, byHome: [], byCategory: [], bySupplier: [], byMonth: [] };
    const values = await this.receivedValues(user.organisationId, { careHomeIds, from, to, category: query.category });
    const group = <K extends string>(key: (value: ReceivedValue) => K) => {
      const totals = new Map<K, number>();
      for (const value of values) totals.set(key(value), (totals.get(key(value)) ?? 0) + value.pence);
      return totals;
    };
    const homeNames = new Map(values.map((value) => [value.careHomeId, value.careHomeName]));
    const supplierNames = new Map(values.map((value) => [value.supplierId, value.supplierName]));
    const byTotalDescending = <T extends { total: number }>(left: T, right: T) => right.total - left.total;
    return {
      totalSpend: fromPence(values.reduce((sum, value) => sum + value.pence, 0)),
      byHome: [...group((value) => value.careHomeId)].map(([careHomeId, pence]) => ({ careHomeId, careHomeName: homeNames.get(careHomeId) ?? '', total: fromPence(pence) })).sort(byTotalDescending),
      byCategory: [...group((value) => value.category)].map(([category, pence]) => ({ category, total: fromPence(pence) })).sort(byTotalDescending),
      bySupplier: [...group((value) => value.supplierId)].map(([supplierId, pence]) => ({ supplierId, supplierName: supplierNames.get(supplierId) ?? '', total: fromPence(pence) })).sort(byTotalDescending),
      byMonth: [...group((value) => monthKey(value.receivedAt))].map(([month, pence]) => ({ month, total: fromPence(pence) })).sort((left, right) => left.month.localeCompare(right.month)),
    };
  }

  /** Every received delivery in the filter, valued at the order's unit prices. */
  async receivedValues(organisationId: string, filter: ReceivedValueFilter): Promise<ReceivedValue[]> {
    const receipts = await this.prisma.goodsReceipt.findMany({
      where: {
        organisationId,
        ...(filter.from || filter.to ? { receivedAt: { ...(filter.from ? { gte: filter.from } : {}), ...(filter.to ? { lt: filter.to } : {}) } } : {}),
        order: {
          status: { not: 'CANCELLED' },
          ...(filter.careHomeIds ? { careHomeId: { in: filter.careHomeIds } } : {}),
          ...(filter.category ? { request: { budgetCategory: filter.category === UNCATEGORISED ? null : filter.category } } : {}),
        },
      },
      include: {
        order: {
          select: {
            careHomeId: true,
            careHome: { select: { name: true } },
            supplierId: true,
            supplier: { select: { name: true } },
            request: { select: { budgetCategory: true } },
            lines: { select: { id: true, unitPrice: true } },
          },
        },
      },
      orderBy: { receivedAt: 'asc' },
    });
    return receipts.map((receipt) => {
      const prices = new Map(receipt.order.lines.map((line) => [line.id, line.unitPrice.toString()]));
      const entries = (receipt.lines as Array<{ lineId: string; quantity: number }> | null) ?? [];
      const pence = entries.reduce((sum, entry) => sum + lineTotalPence(quantityOf(entry.quantity), prices.get(entry.lineId) ?? 0), 0);
      return {
        receivedAt: receipt.receivedAt,
        careHomeId: receipt.order.careHomeId,
        careHomeName: receipt.order.careHome.name,
        supplierId: receipt.order.supplierId,
        supplierName: receipt.order.supplier.name,
        category: receipt.order.request?.budgetCategory ?? UNCATEGORISED,
        pence,
      };
    });
  }

  /** The homes a spend query may cover for this person, or null for the whole organisation. */
  private homesFor(user: RequestUser, requested?: string): string[] | null {
    const scope = this.access.scope(user, 'procurement:view');
    if (scope.all) return requested ? [requested] : null;
    if (requested) return scope.homeIds.includes(requested) ? [requested] : [];
    return scope.homeIds;
  }

  private monthsAgo(months: number): Date {
    const date = new Date();
    return new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth() - months, 1));
  }
}
