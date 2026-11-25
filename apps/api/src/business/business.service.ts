import { Injectable } from '@nestjs/common';
import { PrismaService } from '@growthplug-care/db';
import { fromPence, homeScopeFor, toPence, type BusinessStats, type FinanceOverview, type RequestUser } from '@growthplug-care/shared-types';
import { scopeToOrganisation } from '../common/helpers/organisation-scope.helper';
import { ProcurementSpendService } from '../procurement/procurement-spend.service';
import { OverviewQueryDto } from './dto/business.dto';
import { budgetStatus, toFigures } from './helpers/budget-variance.helper';
import { homeOrOrganisationWhere } from './helpers/business-scope.helper';
import { assessContract } from './helpers/contract-status.helper';
import { assessLicence } from './helpers/renewal.helper';
import { financialYearLabel, financialYearOf, financialYearRange, forecastYearEnd } from './helpers/run-rate.helper';
import { LICENCE_RENEWING_DAYS, STATS_CONTRACT_SCAN_LIMIT } from './constants/business.constants';
import type { FinanceLine } from './interfaces/business.interface';

const WHOLE_ORGANISATION = 'Whole organisation';

/** The finance overview and the counts shown on the dashboard. */
@Injectable()
export class BusinessService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly spend: ProcurementSpendService,
  ) {}

  async overview(user: RequestUser, query: OverviewQueryDto): Promise<FinanceOverview> {
    const now = new Date();
    const currentFinancialYear = financialYearOf(now);
    const financialYear = query.financialYear ?? currentFinancialYear;
    const rows = await this.prisma.budgetLine.findMany({
      where: { ...scopeToOrganisation(user.organisationId), ...homeOrOrganisationWhere(user, 'business:view'), financialYear, ...(query.careHomeId ? { careHomeId: query.careHomeId } : {}) },
      include: { careHome: { select: { name: true } } },
    });
    const lines: FinanceLine[] = rows.map((row) => ({ careHomeId: row.careHomeId, category: row.category, budgetPence: toPence(row.budgetAmount.toString()), actualPence: toPence(row.actualAmount.toString()) }));
    const homeNames = new Map(rows.filter((row) => row.careHomeId).map((row) => [row.careHomeId as string, row.careHome?.name ?? '']));

    const figures = (subset: FinanceLine[]) => {
      const budget = subset.reduce((sum, line) => sum + line.budgetPence, 0);
      const actual = subset.reduce((sum, line) => sum + line.actualPence, 0);
      return toFigures(budget, actual, forecastYearEnd(actual, financialYear, now));
    };
    const groups = <K extends string | null>(key: (line: FinanceLine) => K) => {
      const map = new Map<K, FinanceLine[]>();
      for (const line of lines) map.set(key(line), [...(map.get(key(line)) ?? []), line]);
      return map;
    };

    const { start, end } = financialYearRange(financialYear);
    const scope = homeScopeFor(user.access, 'business:view');
    const careHomeIds = query.careHomeId ? [query.careHomeId] : scope.all ? null : scope.homeIds;
    const received = careHomeIds && !careHomeIds.length ? [] : await this.spend.receivedValues(user.organisationId, { careHomeIds, from: start, to: end });

    return {
      financialYear,
      currentFinancialYear,
      yearLabel: financialYearLabel(financialYear),
      scopeLabel: query.careHomeId ? (homeNames.get(query.careHomeId) ?? 'One care home') : scope.all ? 'All homes' : 'Your homes',
      totals: figures(lines),
      byCategory: [...groups((line) => line.category)].map(([category, subset]) => ({ category, ...figures(subset) })).sort((left, right) => right.actual - left.actual),
      byHome: [...groups((line) => line.careHomeId)].map(([careHomeId, subset]) => ({ careHomeId, careHomeName: careHomeId ? (homeNames.get(careHomeId) ?? '') : WHOLE_ORGANISATION, ...figures(subset) })).sort((left, right) => right.actual - left.actual),
      receivedSpend: fromPence(received.reduce((sum, value) => sum + value.pence, 0)),
    };
  }

  /** Counts for the dashboard, limited to homes the user may see (and organisation-wide records for those who may see them). */
  async stats(user: RequestUser, homeIds: string[]): Promise<BusinessStats> {
    const now = new Date();
    const financialYear = financialYearOf(now);
    const scope = homeScopeFor(user.access, 'business:view');
    const ids = scope.all ? homeIds : homeIds.filter((id) => scope.homeIds.includes(id));
    const scopeWhere = scope.all ? { OR: [{ careHomeId: { in: ids } }, { careHomeId: null }] } : { careHomeId: { in: ids } };
    const base = { ...scopeToOrganisation(user.organisationId), ...scopeWhere };
    const horizon = new Date(new Date(now).setUTCHours(0, 0, 0, 0) + (LICENCE_RENEWING_DAYS + 1) * 86_400_000);

    const [contracts, licences, budgetLines] = await Promise.all([
      this.prisma.businessContract.findMany({ where: { ...base, status: { not: 'TERMINATED' } }, take: STATS_CONTRACT_SCAN_LIMIT }),
      this.prisma.itLicence.findMany({ where: { ...base, status: 'ACTIVE', renewalDate: { lt: horizon } }, select: { status: true, renewalDate: true } }),
      this.prisma.budgetLine.findMany({ where: { ...base, financialYear }, select: { category: true, budgetAmount: true, actualAmount: true } }),
    ]);
    const byCategory = new Map<string, { budget: number; actual: number }>();
    for (const line of budgetLines) {
      const entry = byCategory.get(line.category) ?? { budget: 0, actual: 0 };
      entry.budget += toPence(line.budgetAmount.toString());
      entry.actual += toPence(line.actualAmount.toString());
      byCategory.set(line.category, entry);
    }
    return {
      contractsExpiring: contracts.filter((contract) => assessContract(contract, now).status === 'EXPIRING').length,
      licencesRenewing: licences.filter((licence) => assessLicence(licence, now).renewalState !== 'OK').length,
      overBudgetCategories: [...byCategory.values()].filter((entry) => budgetStatus(entry.budget, entry.actual) === 'OVER').length,
      ytdSpend: fromPence([...byCategory.values()].reduce((sum, entry) => sum + entry.actual, 0)),
    };
  }
}
