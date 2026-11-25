import { BadRequestException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '@growthplug-care/db';
import { startOfUtcDay } from '@growthplug-care/shared-utils';
import {
  MEAL_TYPES,
  type Allergen,
  type DietaryTag,
  type MealSchedule,
  type MealScheduleDay,
  type MealType,
  type MenuConflicts,
  type MenuItemConflicts,
  type RequestUser,
} from '@growthplug-care/shared-types';
import { AccessService } from '../access/access.service';
import { scopeToOrganisation } from '../common/helpers/organisation-scope.helper';
import { DAY_MS, SCHEDULE_DAYS } from './constants/catering.constants';
import { DietaryService } from './dietary.service';
import { ScheduleQueryDto } from './dto/catering.dto';
import { findMealConflicts } from './helpers/allergen-conflict.helper';
import { countSpecialDiets, type DietaryResidentRow } from './helpers/dietary.helper';
import { kitchenName } from './helpers/dietary.helper';
import { menuPositionFor, pickMenuFor } from './helpers/menu.helper';

type PlanMenu = { id: string; name: string; careHomeId: string | null; startDate: Date; endDate: Date | null; cycleWeeks: number; items: PlanItem[] };
type PlanItem = { id: string; weekNumber: number; dayOfWeek: number; mealType: string; name: string; description: string | null; allergens: string[]; dietaryTags: string[] };

const withProfile = (rows: DietaryResidentRow[]) => rows.filter((row) => !!row.dietaryProfile);
const dietOf = (row: DietaryResidentRow) => ({ allergens: row.dietaryProfile?.allergens ?? [], textureLevel: row.dietaryProfile?.textureLevel ?? null, isVegetarian: row.dietaryProfile?.isVegetarian ?? false, isHalal: row.dietaryProfile?.isHalal ?? false });

/** Matches published menus to residents' diets: the day-by-day meal schedule and the conflict report. */
@Injectable()
export class MealPlanService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly access: AccessService,
    private readonly dietary: DietaryService,
  ) {}

  /** The next seven days of meals for a home with how many special diets each needs to cater for. */
  async schedule(user: RequestUser, query: ScheduleQueryDto): Promise<MealSchedule> {
    const careHomeId = this.resolveHome(user, query.careHomeId);
    const start = startOfUtcDay(query.date ? new Date(query.date) : new Date());
    if (Number.isNaN(start.getTime())) throw new BadRequestException('That date is not valid.');
    const end = new Date(start.getTime() + (SCHEDULE_DAYS - 1) * DAY_MS);
    const [menus, residents] = await Promise.all([this.publishedMenus(user.organisationId, [careHomeId], end), this.dietary.residentsForPlanning(user.organisationId, [careHomeId])]);
    const planned = withProfile(residents);
    const days: MealScheduleDay[] = [];
    for (let offset = 0; offset < SCHEDULE_DAYS; offset++) {
      const date = new Date(start.getTime() + offset * DAY_MS);
      const menu = pickMenuFor(menus, careHomeId, date);
      const position = menu ? menuPositionFor(date, menu) : null;
      const todays = menu && position ? menu.items.filter((item) => item.weekNumber === position.weekNumber && item.dayOfWeek === position.dayOfWeek) : [];
      days.push({
        date: date.toISOString().slice(0, 10),
        dayOfWeek: position?.dayOfWeek ?? ((date.getUTCDay() + 6) % 7) + 1,
        meals: MEAL_TYPES.filter((meal) => todays.some((item) => item.mealType === meal)).map((meal) => {
          const items = todays.filter((item) => item.mealType === meal);
          const affected = new Set<string>();
          for (const resident of planned) if (items.some((item) => findMealConflicts(item, dietOf(resident)).length)) affected.add(resident.id);
          return { mealType: meal as MealType, items: items.map((item) => ({ id: item.id, name: item.name, allergens: item.allergens as Allergen[], dietaryTags: item.dietaryTags as DietaryTag[] })), conflictResidents: affected.size };
        }),
      });
    }
    const current = pickMenuFor(menus, careHomeId, start);
    return { careHomeId, menuId: current?.id ?? null, menuName: current?.name ?? null, dietCounts: countSpecialDiets(residents), days };
  }

  /** Which residents cannot safely be served each dish on a menu. Names are first name and initial only. */
  async menuConflicts(user: RequestUser, menuId: string): Promise<MenuConflicts> {
    const menu = await this.prisma.menu.findFirst({ where: { ...scopeToOrganisation(user.organisationId), id: menuId }, include: { items: true } });
    const visible = this.visibleHomeIds(user);
    if (!menu || (menu.careHomeId && !visible.includes(menu.careHomeId))) throw new NotFoundException('Menu not found.');
    const homeIds = menu.careHomeId ? [menu.careHomeId] : visible;
    if (!homeIds.length) throw new ForbiddenException('You do not have access to any care home.');
    const residents = withProfile(await this.dietary.residentsForPlanning(user.organisationId, homeIds));
    const touched = new Set<string>();
    const items: MenuItemConflicts[] = [];
    let totalConflicts = 0;
    for (const item of [...menu.items].sort((a, b) => a.weekNumber - b.weekNumber || a.dayOfWeek - b.dayOfWeek)) {
      const affected = residents
        .map((resident) => ({ resident, conflicts: findMealConflicts(item, dietOf(resident)) }))
        .filter((entry) => entry.conflicts.length);
      if (!affected.length) continue;
      totalConflicts += affected.length;
      for (const entry of affected) touched.add(entry.resident.id);
      items.push({
        itemId: item.id,
        weekNumber: item.weekNumber,
        dayOfWeek: item.dayOfWeek,
        mealType: item.mealType as MealType,
        name: item.name,
        residents: affected.map(({ resident, conflicts }) => ({ residentId: resident.id, name: kitchenName(resident.firstName, resident.lastName), room: resident.room?.name ?? null, careHomeName: resident.careHome.name, conflicts })),
      });
    }
    await this.dietary.logAccess(user, [...touched], 'Menu conflicts checked');
    return { menuId, totalConflicts, items };
  }

  /** Resident and dish pairs with an allergen clash on today's menus, across the homes. */
  async allergenConflictsToday(organisationId: string, careHomeIds: string[], today: Date): Promise<number> {
    if (!careHomeIds.length) return 0;
    const [menus, residents] = await Promise.all([this.publishedMenus(organisationId, careHomeIds, today), this.dietary.residentsForPlanning(organisationId, careHomeIds)]);
    let total = 0;
    for (const careHomeId of careHomeIds) {
      const menu = pickMenuFor(menus, careHomeId, today);
      const position = menu ? menuPositionFor(today, menu) : null;
      if (!menu || !position) continue;
      const items = menu.items.filter((item) => item.weekNumber === position.weekNumber && item.dayOfWeek === position.dayOfWeek);
      for (const resident of withProfile(residents).filter((row) => row.careHomeId === careHomeId)) {
        total += items.filter((item) => findMealConflicts(item, dietOf(resident)).some((conflict) => conflict.kind === 'ALLERGEN')).length;
      }
    }
    return total;
  }

  /** Published menus that apply to any of the homes and have started by `until`. */
  publishedMenus(organisationId: string, careHomeIds: string[], until: Date): Promise<PlanMenu[]> {
    return this.prisma.menu.findMany({
      where: { organisationId, status: 'PUBLISHED', startDate: { lte: until }, OR: [{ careHomeId: null }, { careHomeId: { in: careHomeIds } }] },
      include: { items: true },
    }) as unknown as Promise<PlanMenu[]>;
  }

  /** The homes the user may see catering for. */
  visibleHomeIds(user: RequestUser): string[] {
    const scope = this.access.scope(user, 'catering:view');
    return scope.all ? user.access.allHomeIds : scope.homeIds;
  }

  private resolveHome(user: RequestUser, requested: string | undefined): string {
    const visible = this.visibleHomeIds(user);
    if (requested) {
      if (!visible.includes(requested)) throw new ForbiddenException('You do not have access to this care home.');
      return requested;
    }
    if (visible.length === 1) return visible[0];
    throw new BadRequestException('Choose a care home.');
  }
}
