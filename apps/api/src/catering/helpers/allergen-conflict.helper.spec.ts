import { findMealConflicts } from './allergen-conflict.helper';

const diet = { allergens: [] as string[], textureLevel: null as string | null, isVegetarian: false, isHalal: false };
const dish = (over: Partial<{ name: string; description: string; allergens: string[]; dietaryTags: string[] }> = {}) => ({ name: 'Shepherd’s pie', description: null, allergens: [] as string[], dietaryTags: [] as string[], ...over });

describe('findMealConflicts', () => {
  it('has no conflicts for an ordinary diet', () => {
    expect(findMealConflicts(dish({ allergens: ['MILK', 'GLUTEN'] }), diet)).toEqual([]);
  });

  it('flags a listed allergen the dish contains', () => {
    const result = findMealConflicts(dish({ allergens: ['MILK', 'EGGS'] }), { ...diet, allergens: ['EGGS'] });
    expect(result).toEqual([{ kind: 'ALLERGEN', detail: 'Contains eggs' }]);
  });
  it('ignores allergens the dish does not contain, whatever the case', () => {
    expect(findMealConflicts(dish({ allergens: ['milk'] }), { ...diet, allergens: ['PEANUTS'] })).toEqual([]);
    expect(findMealConflicts(dish({ allergens: ['milk'] }), { ...diet, allergens: ['MILK'] })).toHaveLength(1);
  });
  it('matches free-text allergies against the dish name and description', () => {
    expect(findMealConflicts(dish({ name: 'Strawberries and cream' }), { ...diet, allergens: ['strawberries'] })).toEqual([{ kind: 'ALLERGEN', detail: 'May contain strawberries' }]);
    expect(findMealConflicts(dish({ name: 'Rice pudding' }), { ...diet, allergens: ['strawberries'] })).toEqual([]);
  });
  it('ignores blank allergen entries', () => {
    expect(findMealConflicts(dish(), { ...diet, allergens: ['  ', ''] })).toEqual([]);
  });

  it('flags hard foods for a modified texture', () => {
    const result = findMealConflicts(dish({ name: 'Crusty bread and cheese' }), { ...diet, textureLevel: 'LEVEL_5_MINCED_MOIST' });
    expect(result).toEqual([{ kind: 'TEXTURE', detail: '“crusty” is not suitable for a modified texture' }]);
  });
  it('lets a texture-modified version of the dish through', () => {
    expect(findMealConflicts(dish({ name: 'Crusty bread and cheese', dietaryTags: ['TEXTURE_MODIFIED'] }), { ...diet, textureLevel: 'LEVEL_4_PUREED' })).toEqual([]);
  });
  it('does not apply texture rules to a regular diet', () => {
    expect(findMealConflicts(dish({ name: 'Crunchy salad' }), { ...diet, textureLevel: 'LEVEL_7_REGULAR' })).toEqual([]);
    expect(findMealConflicts(dish({ name: 'Crunchy salad' }), diet)).toEqual([]);
  });
  it('matches whole words only', () => {
    expect(findMealConflicts(dish({ name: 'Rawlings stew' }), { ...diet, textureLevel: 'LEVEL_6_SOFT_BITE_SIZED' })).toEqual([]);
  });

  it('needs a vegetarian or vegan tag for a vegetarian diet', () => {
    expect(findMealConflicts(dish(), { ...diet, isVegetarian: true })).toEqual([{ kind: 'VEGETARIAN', detail: 'Not marked as vegetarian' }]);
    expect(findMealConflicts(dish({ dietaryTags: ['VEGETARIAN'] }), { ...diet, isVegetarian: true })).toEqual([]);
    expect(findMealConflicts(dish({ dietaryTags: ['VEGAN'] }), { ...diet, isVegetarian: true })).toEqual([]);
  });
  it('needs a halal tag for a halal diet', () => {
    expect(findMealConflicts(dish(), { ...diet, isHalal: true })).toEqual([{ kind: 'HALAL', detail: 'Not marked as halal' }]);
    expect(findMealConflicts(dish({ dietaryTags: ['HALAL'] }), { ...diet, isHalal: true })).toEqual([]);
  });
  it('reports every kind of conflict together', () => {
    const kinds = findMealConflicts(dish({ name: 'Crunchy peanut bar', allergens: ['PEANUTS'] }), { allergens: ['PEANUTS'], textureLevel: 'LEVEL_4_PUREED', isVegetarian: true, isHalal: true }).map((entry) => entry.kind);
    expect(kinds).toEqual(['ALLERGEN', 'TEXTURE', 'VEGETARIAN', 'HALAL']);
  });
});
