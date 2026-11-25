import {
  ALLERGENS,
  ALLERGEN_LABELS,
  DAY_LABELS,
  DIETARY_TAGS,
  DIETARY_TAG_LABELS,
  DIET_TYPES,
  FLUID_LEVELS,
  FLUID_LEVEL_LABELS,
  KITCHEN_CHECK_LABELS,
  KITCHEN_CHECK_TYPES,
  MEAL_TYPES,
  MEAL_TYPE_LABELS,
  TEXTURE_LEVELS,
  TEXTURE_LEVEL_LABELS,
} from '@growthplug-care/shared-types';
import type { KitchenCheckForm } from '../interfaces/catering.interface';

type Tone = 'g' | 'a' | 'r' | 'b' | 'n';

export const MENU_STATUS_TONES: Record<string, { tone: Tone; label: string }> = {
  DRAFT: { tone: 'a', label: 'Draft' },
  PUBLISHED: { tone: 'g', label: 'Published' },
  ARCHIVED: { tone: 'n', label: 'Archived' },
};

export const MENU_STATUS_OPTIONS = [
  { value: 'DRAFT', label: 'Draft' },
  { value: 'PUBLISHED', label: 'Published' },
  { value: 'ARCHIVED', label: 'Archived' },
];

export const ALLERGEN_OPTIONS = ALLERGENS.map((value) => ({ value, label: ALLERGEN_LABELS[value] }));
export const DIETARY_TAG_OPTIONS = DIETARY_TAGS.map((value) => ({ value, label: DIETARY_TAG_LABELS[value] }));
export const TEXTURE_OPTIONS = TEXTURE_LEVELS.map((value) => ({ value, label: TEXTURE_LEVEL_LABELS[value] }));
export const FLUID_OPTIONS = FLUID_LEVELS.map((value) => ({ value, label: FLUID_LEVEL_LABELS[value] }));
export const DIET_TYPE_OPTIONS = DIET_TYPES.map((value) => ({ value, label: value }));
export const MEAL_OPTIONS = MEAL_TYPES.map((value) => ({ value, label: MEAL_TYPE_LABELS[value] }));
export const DAY_OPTIONS = DAY_LABELS.map((label, index) => ({ value: String(index + 1), label }));
export const KITCHEN_CHECK_OPTIONS = KITCHEN_CHECK_TYPES.map((value) => ({ value, label: KITCHEN_CHECK_LABELS[value] }));

export const CONFLICT_KIND_LABELS: Record<string, string> = { ALLERGEN: 'Allergen', TEXTURE: 'Texture', VEGETARIAN: 'Vegetarian', HALAL: 'Halal' };

export const KITCHEN_PASS_TONES: Record<string, { tone: Tone; label: string }> = { true: { tone: 'g', label: 'Passed' }, false: { tone: 'r', label: 'Failed' } };

/** What the safe range is, shown beside the number box so nobody has to remember it. */
export const TEMPERATURE_HINTS: Record<string, string> = {
  FRIDGE_TEMPERATURE: 'Safe range: 0 to 5 °C',
  FREEZER_TEMPERATURE: 'Safe at -18 °C or colder',
  HOT_HOLDING: 'Safe at 63 °C or hotter',
};

export const EMPTY_KITCHEN_CHECK_FORM: KitchenCheckForm = { careHomeId: '', checkType: 'FRIDGE_TEMPERATURE', equipment: '', valueNumber: '', passed: true, notes: '', correctiveAction: '' };

export const EMPTY_DIETARY_FORM = {
  dietType: '',
  textureLevel: '',
  fluidLevel: '',
  allergens: [] as string[],
  otherAllergens: '',
  likes: '',
  dislikes: '',
  supportNeeded: '',
  isVegetarian: false,
  isHalal: false,
  notes: '',
};
