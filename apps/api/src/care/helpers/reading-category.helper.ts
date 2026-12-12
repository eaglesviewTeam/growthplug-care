export interface ReadingCategoryRules {
  name: string;
  unit: string | null;
  isNumeric: boolean;
  normalMin: number | null;
  normalMax: number | null;
}

/** What is wrong with a value for one of the home's own kinds of reading, or null when it can be saved. */
export function validateCustomReading(category: ReadingCategoryRules, value: { valueNumber?: number | null; valueText?: string | null }): string | null {
  if (category.isNumeric) return value.valueNumber === null || value.valueNumber === undefined || !Number.isFinite(value.valueNumber) ? `Enter a number for ${category.name}.` : null;
  return value.valueText?.trim() ? null : `Write what you observed for ${category.name}.`;
}

/** A number outside the range the home set is flagged for a clinical lead. */
export function flagCustomReading(category: ReadingCategoryRules, valueNumber: number | null | undefined): { isFlagged: boolean; flagReason: string | null } {
  if (!category.isNumeric || valueNumber === null || valueNumber === undefined) return { isFlagged: false, flagReason: null };
  const unit = category.unit ? ` ${category.unit}` : '';
  if (category.normalMin !== null && valueNumber < category.normalMin) return { isFlagged: true, flagReason: `${category.name} of ${valueNumber}${unit} is below the usual ${category.normalMin}${unit}.` };
  if (category.normalMax !== null && valueNumber > category.normalMax) return { isFlagged: true, flagReason: `${category.name} of ${valueNumber}${unit} is above the usual ${category.normalMax}${unit}.` };
  return { isFlagged: false, flagReason: null };
}
