import type { Allergen, DietaryTag, KitchenCheckType, MealType, MenuItemView, MenuStatus, MenuSummary } from '@growthplug-care/shared-types';
import type { KitchenCheckView } from '@growthplug-care/shared-types';

export const MENU_SUMMARY_INCLUDE = { careHome: { select: { name: true } }, _count: { select: { items: true } } } as const;

export function toMenuSummary(row: any): MenuSummary {
  return {
    id: row.id,
    name: row.name,
    status: row.status as MenuStatus,
    careHomeId: row.careHomeId,
    careHomeName: row.careHome?.name ?? 'All homes',
    startDate: row.startDate.toISOString(),
    endDate: row.endDate?.toISOString() ?? null,
    cycleWeeks: row.cycleWeeks,
    itemCount: row._count?.items ?? 0,
    publishedAt: row.publishedAt?.toISOString() ?? null,
  };
}

export function toMenuItemView(row: any): MenuItemView {
  return {
    id: row.id,
    weekNumber: row.weekNumber,
    dayOfWeek: row.dayOfWeek,
    mealType: row.mealType as MealType,
    name: row.name,
    description: row.description,
    allergens: row.allergens as Allergen[],
    dietaryTags: row.dietaryTags as DietaryTag[],
  };
}

export function toKitchenCheckView(row: any, names: Map<string, string>): KitchenCheckView {
  return {
    id: row.id,
    careHomeId: row.careHomeId,
    careHomeName: row.careHome.name,
    checkType: row.checkType as KitchenCheckType,
    equipment: row.equipment,
    recordedAt: row.recordedAt.toISOString(),
    recordedByName: names.get(row.recordedById) ?? null,
    valueNumber: row.valueNumber,
    passed: row.passed,
    notes: row.notes,
    correctiveAction: row.correctiveAction,
  };
}
