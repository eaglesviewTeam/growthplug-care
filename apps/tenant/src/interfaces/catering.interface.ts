export interface KitchenCheckForm {
  careHomeId: string;
  checkType: string;
  equipment: string;
  valueNumber: string;
  passed: boolean;
  notes: string;
  correctiveAction: string;
}

export interface MenuForm {
  name: string;
  careHomeId: string;
  startDate: string;
  endDate: string;
  cycleWeeks: string;
}

/** One dish in the weekly grid editor. */
export interface MenuItemForm {
  weekNumber: number;
  dayOfWeek: number;
  mealType: string;
  name: string;
  description: string;
  allergens: string[];
  dietaryTags: string[];
}
