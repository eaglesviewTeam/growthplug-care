/** The 14 allergens that must be declared in the UK and EU. */
export const ALLERGENS = ['CELERY', 'GLUTEN', 'CRUSTACEANS', 'EGGS', 'FISH', 'LUPIN', 'MILK', 'MOLLUSCS', 'MUSTARD', 'NUTS', 'PEANUTS', 'SESAME', 'SOYA', 'SULPHITES'] as const;
export type Allergen = (typeof ALLERGENS)[number];

export const ALLERGEN_LABELS: Record<Allergen, string> = {
  CELERY: 'Celery',
  GLUTEN: 'Cereals containing gluten',
  CRUSTACEANS: 'Crustaceans',
  EGGS: 'Eggs',
  FISH: 'Fish',
  LUPIN: 'Lupin',
  MILK: 'Milk',
  MOLLUSCS: 'Molluscs',
  MUSTARD: 'Mustard',
  NUTS: 'Tree nuts',
  PEANUTS: 'Peanuts',
  SESAME: 'Sesame',
  SOYA: 'Soya',
  SULPHITES: 'Sulphur dioxide and sulphites',
};

/** The IDDSI food texture levels, most modified first. */
export const TEXTURE_LEVELS = ['LEVEL_3_LIQUIDISED', 'LEVEL_4_PUREED', 'LEVEL_5_MINCED_MOIST', 'LEVEL_6_SOFT_BITE_SIZED', 'LEVEL_7_EASY_TO_CHEW', 'LEVEL_7_REGULAR'] as const;
export type TextureLevel = (typeof TEXTURE_LEVELS)[number];

export const TEXTURE_LEVEL_LABELS: Record<TextureLevel, string> = {
  LEVEL_3_LIQUIDISED: 'Level 3: liquidised',
  LEVEL_4_PUREED: 'Level 4: pureed',
  LEVEL_5_MINCED_MOIST: 'Level 5: minced and moist',
  LEVEL_6_SOFT_BITE_SIZED: 'Level 6: soft and bite-sized',
  LEVEL_7_EASY_TO_CHEW: 'Level 7: easy to chew',
  LEVEL_7_REGULAR: 'Level 7: regular',
};

/** The IDDSI drink levels. */
export const FLUID_LEVELS = ['LEVEL_0_THIN', 'LEVEL_1_SLIGHTLY_THICK', 'LEVEL_2_MILDLY_THICK', 'LEVEL_3_MODERATELY_THICK', 'LEVEL_4_EXTREMELY_THICK'] as const;
export type FluidLevel = (typeof FLUID_LEVELS)[number];

export const FLUID_LEVEL_LABELS: Record<FluidLevel, string> = {
  LEVEL_0_THIN: 'Level 0: thin (normal drinks)',
  LEVEL_1_SLIGHTLY_THICK: 'Level 1: slightly thick',
  LEVEL_2_MILDLY_THICK: 'Level 2: mildly thick',
  LEVEL_3_MODERATELY_THICK: 'Level 3: moderately thick',
  LEVEL_4_EXTREMELY_THICK: 'Level 4: extremely thick',
};

export const DIET_TYPES = ['Standard', 'Diabetic', 'Reduced sugar', 'High calorie', 'Low salt', 'Gluten free', 'Dairy free', 'Fortified', 'Other'] as const;

export const MEAL_TYPES = ['BREAKFAST', 'LUNCH', 'TEA', 'SUPPER', 'SNACK'] as const;
export type MealType = (typeof MEAL_TYPES)[number];

export const MEAL_TYPE_LABELS: Record<MealType, string> = { BREAKFAST: 'Breakfast', LUNCH: 'Lunch', TEA: 'Tea', SUPPER: 'Supper', SNACK: 'Snack' };

/** 1 is Monday and 7 is Sunday. */
export const DAY_LABELS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'] as const;

/** Tags a dish can carry. VEGETARIAN and HALAL must be present for those diets to be served it. */
export const DIETARY_TAGS = ['VEGETARIAN', 'VEGAN', 'HALAL', 'GLUTEN_FREE', 'DAIRY_FREE', 'TEXTURE_MODIFIED', 'LOW_SUGAR', 'HIGH_CALORIE'] as const;
export type DietaryTag = (typeof DIETARY_TAGS)[number];

export const DIETARY_TAG_LABELS: Record<DietaryTag, string> = {
  VEGETARIAN: 'Vegetarian',
  VEGAN: 'Vegan',
  HALAL: 'Halal',
  GLUTEN_FREE: 'Gluten free',
  DAIRY_FREE: 'Dairy free',
  TEXTURE_MODIFIED: 'Texture-modified version available',
  LOW_SUGAR: 'Low sugar',
  HIGH_CALORIE: 'High calorie',
};

export const MENU_STATUSES = ['DRAFT', 'PUBLISHED', 'ARCHIVED'] as const;
export type MenuStatus = (typeof MENU_STATUSES)[number];

export const KITCHEN_CHECK_TYPES = ['FRIDGE_TEMPERATURE', 'FREEZER_TEMPERATURE', 'HOT_HOLDING', 'PROBE_CALIBRATION', 'CLEANING', 'DELIVERY', 'OPENING', 'CLOSING'] as const;
export type KitchenCheckType = (typeof KITCHEN_CHECK_TYPES)[number];

export const KITCHEN_CHECK_LABELS: Record<KitchenCheckType, string> = {
  FRIDGE_TEMPERATURE: 'Fridge temperature',
  FREEZER_TEMPERATURE: 'Freezer temperature',
  HOT_HOLDING: 'Hot holding temperature',
  PROBE_CALIBRATION: 'Probe calibration',
  CLEANING: 'Kitchen cleaning',
  DELIVERY: 'Delivery check',
  OPENING: 'Opening check',
  CLOSING: 'Closing check',
};

/** Safe limits in degrees Celsius. A reading outside the limit fails the check. */
export const KITCHEN_TEMPERATURE_LIMITS = {
  FRIDGE_TEMPERATURE: { min: 0, max: 5 },
  FREEZER_TEMPERATURE: { max: -18 },
  HOT_HOLDING: { min: 63 },
} as const;

/** The checks that are read from a thermometer. */
export const TEMPERATURE_CHECK_TYPES: KitchenCheckType[] = ['FRIDGE_TEMPERATURE', 'FREEZER_TEMPERATURE', 'HOT_HOLDING'];

export interface DietaryProfileView {
  dietType: string | null;
  textureLevel: TextureLevel | null;
  fluidLevel: FluidLevel | null;
  /** Values from ALLERGENS, or free text for anything else. */
  allergens: string[];
  likes: string | null;
  dislikes: string | null;
  supportNeeded: string | null;
  isVegetarian: boolean;
  isHalal: boolean;
  notes: string | null;
  reviewedAt: string | null;
}

/** All the kitchen is shown about a resident: a first name and initial, the room and the diet. */
export interface DietaryEntryView {
  residentId: string;
  careHomeId: string;
  careHomeName: string;
  name: string;
  room: string | null;
  hasProfile: boolean;
  isSpecialDiet: boolean;
  profile: DietaryProfileView | null;
}

export interface MenuSummary {
  id: string;
  name: string;
  status: MenuStatus;
  careHomeId: string | null;
  /** "All homes" for an organisation-wide menu. */
  careHomeName: string;
  startDate: string;
  endDate: string | null;
  cycleWeeks: number;
  itemCount: number;
  publishedAt: string | null;
}

export interface MenuItemView {
  id: string;
  weekNumber: number;
  dayOfWeek: number;
  mealType: MealType;
  name: string;
  description: string | null;
  allergens: Allergen[];
  dietaryTags: DietaryTag[];
}

export interface MenuDetail extends MenuSummary {
  items: MenuItemView[];
  permissions: { canEdit: boolean; canPublish: boolean };
}

export const CONFLICT_KINDS = ['ALLERGEN', 'TEXTURE', 'VEGETARIAN', 'HALAL'] as const;
export type ConflictKind = (typeof CONFLICT_KINDS)[number];

export interface MealConflict {
  kind: ConflictKind;
  detail: string;
}

export interface MenuItemConflictResident {
  residentId: string;
  name: string;
  room: string | null;
  careHomeName: string;
  conflicts: MealConflict[];
}

export interface MenuItemConflicts {
  itemId: string;
  weekNumber: number;
  dayOfWeek: number;
  mealType: MealType;
  name: string;
  residents: MenuItemConflictResident[];
}

export interface MenuConflicts {
  menuId: string;
  totalConflicts: number;
  items: MenuItemConflicts[];
}

export interface MealScheduleMeal {
  mealType: MealType;
  items: Array<{ id: string; name: string; allergens: Allergen[]; dietaryTags: DietaryTag[] }>;
  /** Residents who cannot safely be served at least one dish on this meal. */
  conflictResidents: number;
}

export interface MealScheduleDay {
  date: string;
  dayOfWeek: number;
  meals: MealScheduleMeal[];
}

/** Counts of the special diets in the home, shown beside the meals. */
export interface SpecialDietCounts {
  residents: number;
  specialDiets: number;
  withAllergens: number;
  modifiedTexture: number;
  thickenedFluids: number;
  vegetarian: number;
  halal: number;
}

export interface MealSchedule {
  careHomeId: string | null;
  menuId: string | null;
  menuName: string | null;
  dietCounts: SpecialDietCounts;
  days: MealScheduleDay[];
}

export interface KitchenCheckView {
  id: string;
  careHomeId: string;
  careHomeName: string;
  checkType: KitchenCheckType;
  equipment: string | null;
  recordedAt: string;
  recordedByName: string | null;
  valueNumber: number | null;
  passed: boolean;
  notes: string | null;
  correctiveAction: string | null;
}

export interface CateringStats {
  specialDiets: number;
  allergenConflicts: number;
  failedChecksThisWeek: number;
  missingChecksToday: number;
  menusPublished: number;
}
