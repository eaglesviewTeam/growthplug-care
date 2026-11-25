import { ALLERGENS, ALLERGEN_LABELS, type Allergen, type MealConflict } from '@growthplug-care/shared-types';
import { TEXTURE_RISK_KEYWORDS } from '../constants/catering.constants';
import type { DietFacts, DishFacts } from '../interfaces/catering.interface';

const KNOWN = new Set<string>(ALLERGENS);
const riskPattern = new RegExp(`\\b(${TEXTURE_RISK_KEYWORDS.join('|')})\\b`, 'i');

const textOf = (dish: DishFacts) => `${dish.name} ${dish.description ?? ''}`.toLowerCase();

/** The profile can list the 14 allergens by value or any free text ("strawberries"). Free text is matched against the dish's words. */
function allergenConflicts(dish: DishFacts, diet: DietFacts): MealConflict[] {
  const dishAllergens = new Set(dish.allergens.map((value) => value.trim().toUpperCase()));
  const dishLabels = new Set(dish.allergens.map((value) => (ALLERGEN_LABELS[value.trim().toUpperCase() as Allergen] ?? value).toLowerCase()));
  const dishText = textOf(dish);
  const found: MealConflict[] = [];
  for (const entry of diet.allergens) {
    const value = entry.trim();
    if (!value) continue;
    const upper = value.toUpperCase();
    if (KNOWN.has(upper)) {
      if (dishAllergens.has(upper)) found.push({ kind: 'ALLERGEN', detail: `Contains ${ALLERGEN_LABELS[upper as Allergen].toLowerCase()}` });
      continue;
    }
    const lower = value.toLowerCase();
    if (dishLabels.has(lower) || dishText.includes(lower)) found.push({ kind: 'ALLERGEN', detail: `May contain ${lower}` });
  }
  return found;
}

/** A modified texture is needed for any level other than regular. */
function needsModifiedTexture(textureLevel: string | null): boolean {
  return !!textureLevel && textureLevel !== 'LEVEL_7_REGULAR';
}

/**
 * Why this dish cannot safely be served to this resident. Texture is judged by keywords in the dish
 * (crunchy, toast, nuts...) and is cleared when the dish is tagged as having a texture-modified version.
 * A vegetarian or halal diet needs the dish to be tagged as such, so an untagged dish is flagged to be safe.
 */
export function findMealConflicts(dish: DishFacts, diet: DietFacts): MealConflict[] {
  const conflicts = allergenConflicts(dish, diet);
  const tags = new Set(dish.dietaryTags.map((tag) => tag.toUpperCase()));
  if (needsModifiedTexture(diet.textureLevel) && !tags.has('TEXTURE_MODIFIED')) {
    const match = riskPattern.exec(textOf(dish));
    if (match) conflicts.push({ kind: 'TEXTURE', detail: `“${match[1].toLowerCase()}” is not suitable for a modified texture` });
  }
  if (diet.isVegetarian && !tags.has('VEGETARIAN') && !tags.has('VEGAN')) conflicts.push({ kind: 'VEGETARIAN', detail: 'Not marked as vegetarian' });
  if (diet.isHalal && !tags.has('HALAL')) conflicts.push({ kind: 'HALAL', detail: 'Not marked as halal' });
  return conflicts;
}
