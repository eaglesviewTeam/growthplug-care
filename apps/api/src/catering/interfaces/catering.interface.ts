import type { Allergen, DietaryTag, KitchenCheckType, MealType } from '@growthplug-care/shared-types';

/** What the conflict rules need to know about one dish. */
export interface DishFacts {
  name: string;
  description?: string | null;
  allergens: string[];
  dietaryTags: string[];
}

/** What the conflict rules need to know about one resident's diet. Nothing else about the person is used. */
export interface DietFacts {
  allergens: string[];
  textureLevel: string | null;
  isVegetarian: boolean;
  isHalal: boolean;
}

export interface MenuItemFacts {
  weekNumber: number;
  dayOfWeek: number;
  mealType: MealType;
  name: string;
  allergens: Allergen[];
  dietaryTags: DietaryTag[];
}

export interface PublishableMenu {
  status: string;
  cycleWeeks: number;
  startDate: Date;
  endDate: Date | null;
}

export interface MenuCandidate {
  id: string;
  careHomeId: string | null;
  startDate: Date;
  endDate: Date | null;
}

export interface KitchenCheckEvaluation {
  passed: boolean;
  /** True for the checks read from a thermometer, which need a number. */
  valueRequired: boolean;
  /** Why it failed, for the person recording it. */
  reason: string | null;
}

export type { KitchenCheckType };
