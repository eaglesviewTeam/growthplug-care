import { Injectable } from '@nestjs/common';
import { PrismaService } from '@growthplug-care/db';
import { startOfUtcDay } from '@growthplug-care/shared-utils';
import type { CateringStats, KitchenCheckType, RequestUser } from '@growthplug-care/shared-types';
import { AccessService } from '../access/access.service';
import { scopeToOrganisation } from '../common/helpers/organisation-scope.helper';
import { DAY_MS, FAILED_CHECK_WINDOW_DAYS } from './constants/catering.constants';
import { SPECIAL_DIET_PROFILE_FILTER } from './helpers/dietary.helper';
import { closingIsDue, missingDailyChecks } from './helpers/kitchen-check.helper';
import { pickMenuFor } from './helpers/menu.helper';
import { MealPlanService } from './meal-plan.service';

/** Counts for the dashboard and the catering landing page. */
@Injectable()
export class CateringService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly access: AccessService,
    private readonly plan: MealPlanService,
  ) {}

  /** Counts across the homes the user may see, narrowed to `homeIds`. */
  async stats(user: RequestUser, homeIds: string[]): Promise<CateringStats> {
    const now = new Date();
    const today = startOfUtcDay(now);
    const visible = scopeToOrganisation(user.organisationId, this.access.homeFilter(user, 'catering:view'));
    const inHomes = { ...visible, careHomeId: { in: homeIds } };
    const weekAgo = new Date(today.getTime() - (FAILED_CHECK_WINDOW_DAYS - 1) * DAY_MS);
    const [specialDiets, allergenConflicts, failedChecksThisWeek, menusPublished, menus, todaysChecks] = await Promise.all([
      this.prisma.resident.count({ where: { ...inHomes, status: 'ADMITTED' as never, dietaryProfile: { is: SPECIAL_DIET_PROFILE_FILTER } } }),
      this.plan.allergenConflictsToday(user.organisationId, homeIds, today),
      this.prisma.kitchenCheck.count({ where: { ...inHomes, passed: false, recordedAt: { gte: weekAgo } } }),
      this.prisma.menu.count({ where: { organisationId: user.organisationId, status: 'PUBLISHED', OR: [{ careHomeId: null }, { careHomeId: { in: homeIds } }] } }),
      this.plan.publishedMenus(user.organisationId, homeIds, today),
      this.prisma.kitchenCheck.findMany({ where: { ...inHomes, checkType: { in: ['OPENING', 'CLOSING'] }, recordedAt: { gte: today, lt: new Date(today.getTime() + DAY_MS) } }, select: { careHomeId: true, checkType: true } }),
    ]);
    // A home with a menu in force today is expected to log its opening and, later in the day, its closing check.
    const includeClosing = closingIsDue(now);
    const missingChecksToday = homeIds.filter((careHomeId) => {
      if (!pickMenuFor(menus, careHomeId, today)) return false;
      const recorded = todaysChecks.filter((check) => check.careHomeId === careHomeId).map((check) => check.checkType as KitchenCheckType);
      return missingDailyChecks(recorded, includeClosing).length > 0;
    }).length;
    return { specialDiets, allergenConflicts, failedChecksThisWeek, missingChecksToday, menusPublished };
  }

  /** The same counts for every home the user can see. */
  statsForUser(user: RequestUser): Promise<CateringStats> {
    return this.stats(user, this.plan.visibleHomeIds(user));
  }
}
