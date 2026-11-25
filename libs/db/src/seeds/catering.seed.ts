import type { PrismaClient } from '../generated-client';

const DAY = 86_400_000;
const startOfToday = () => new Date(new Date().setUTCHours(0, 0, 0, 0));
const daysFromToday = (days: number) => new Date(startOfToday().getTime() + days * DAY);

interface DemoDish {
  day: number;
  meal: 'BREAKFAST' | 'LUNCH' | 'TEA' | 'SUPPER';
  name: string;
  allergens?: string[];
  tags?: string[];
}

const WEEK_ONE: DemoDish[] = [];
const BASE: Array<Omit<DemoDish, 'day'>> = [
  { meal: 'BREAKFAST', name: 'Porridge with honey', allergens: ['GLUTEN', 'MILK'], tags: ['VEGETARIAN', 'TEXTURE_MODIFIED'] },
  { meal: 'BREAKFAST', name: 'Scrambled eggs on toast', allergens: ['EGGS', 'GLUTEN', 'MILK'], tags: ['VEGETARIAN'] },
  { meal: 'LUNCH', name: 'Roast chicken with potatoes and gravy', allergens: ['CELERY', 'GLUTEN'], tags: ['HALAL', 'TEXTURE_MODIFIED'] },
  { meal: 'LUNCH', name: 'Vegetable and lentil casserole', tags: ['VEGAN', 'VEGETARIAN', 'GLUTEN_FREE', 'DAIRY_FREE', 'TEXTURE_MODIFIED'] },
  { meal: 'TEA', name: 'Cheese and tomato sandwiches', allergens: ['GLUTEN', 'MILK'], tags: ['VEGETARIAN'] },
  { meal: 'TEA', name: 'Crunchy apple slices and peanut butter', allergens: ['PEANUTS'], tags: ['VEGETARIAN'] },
  { meal: 'SUPPER', name: 'Hot milky drink and biscuits', allergens: ['MILK', 'GLUTEN'], tags: ['VEGETARIAN'] },
];
for (let day = 1; day <= 7; day++) for (const dish of BASE) WEEK_ONE.push({ day, ...dish });

/** Diets handed out to admitted residents in turn, so the board and the conflict report have something to show. */
const PROFILES = [
  { dietType: 'Standard', textureLevel: 'LEVEL_7_REGULAR', fluidLevel: 'LEVEL_0_THIN', allergens: ['PEANUTS'], likes: 'Fruit, tea with two sugars', isVegetarian: false, isHalal: false },
  { dietType: 'Diabetic', textureLevel: 'LEVEL_5_MINCED_MOIST', fluidLevel: 'LEVEL_2_MILDLY_THICK', allergens: ['EGGS'], supportNeeded: 'Needs help cutting food and a chair with arms', isVegetarian: false, isHalal: false },
  { dietType: 'Standard', textureLevel: 'LEVEL_7_REGULAR', fluidLevel: 'LEVEL_0_THIN', allergens: [], isVegetarian: true, isHalal: false },
  { dietType: 'Standard', textureLevel: 'LEVEL_4_PUREED', fluidLevel: 'LEVEL_3_MODERATELY_THICK', allergens: ['MILK', 'strawberries'], dislikes: 'Fish', isVegetarian: false, isHalal: true },
  { dietType: 'High calorie', textureLevel: 'LEVEL_7_REGULAR', fluidLevel: 'LEVEL_0_THIN', allergens: [], isVegetarian: false, isHalal: false },
] as const;

/**
 * Kitchen checks, a published menu for each home and dietary profiles for the residents already admitted.
 * Run it after the residents are seeded; with no residents it still creates the menus and checks.
 */
export async function seedCatering(
  prisma: PrismaClient,
  context: { organisationId: string; homes: Map<string, string>; users: Map<string, string> },
): Promise<void> {
  const { organisationId, homes, users } = context;
  const createdBy = { id: 'seed', name: 'Demo data' };
  const publishedById = users.get('oakfield') as string;

  const homeEntries = [...homes.entries()];
  for (const [code, careHomeId] of homeEntries.filter(([code]) => ['OAK', 'WIL'].includes(code))) {
    const menu = await prisma.menu.create({
      data: { organisationId, careHomeId, name: `${code === 'OAK' ? 'Oakfield' : 'Willow'} autumn menu`, status: 'PUBLISHED', startDate: daysFromToday(-30), cycleWeeks: 1, publishedAt: daysFromToday(-30), publishedById, createdBy },
    });
    await prisma.menuItem.createMany({
      data: WEEK_ONE.map((dish) => ({ organisationId, menuId: menu.id, weekNumber: 1, dayOfWeek: dish.day, mealType: dish.meal, name: dish.name, allergens: dish.allergens ?? [], dietaryTags: dish.tags ?? [] })),
    });
  }
  // An organisation-wide menu being prepared.
  const draft = await prisma.menu.create({ data: { organisationId, careHomeId: null, name: 'Winter menu (draft)', status: 'DRAFT', startDate: daysFromToday(30), cycleWeeks: 2, createdBy } });
  await prisma.menuItem.createMany({
    data: [
      { organisationId, menuId: draft.id, weekNumber: 1, dayOfWeek: 1, mealType: 'LUNCH', name: 'Beef stew with dumplings', allergens: ['GLUTEN', 'CELERY'], dietaryTags: ['TEXTURE_MODIFIED'] },
      { organisationId, menuId: draft.id, weekNumber: 2, dayOfWeek: 1, mealType: 'LUNCH', name: 'Fish pie', allergens: ['FISH', 'MILK', 'GLUTEN'], dietaryTags: [] },
    ],
  });

  const today = startOfToday();
  const checks: Array<{ home: string; type: string; hoursAfterMidnight: number; value?: number; passed?: boolean; equipment?: string; action?: string }> = [
    { home: 'OAK', type: 'OPENING', hoursAfterMidnight: 6.5 },
    { home: 'OAK', type: 'FRIDGE_TEMPERATURE', hoursAfterMidnight: 7, value: 3.5, equipment: 'Main fridge' },
    { home: 'OAK', type: 'FREEZER_TEMPERATURE', hoursAfterMidnight: 7, value: -20, equipment: 'Chest freezer' },
    { home: 'WIL', type: 'FRIDGE_TEMPERATURE', hoursAfterMidnight: 7.5, value: 7.2, passed: false, equipment: 'Dairy fridge', action: 'Moved the dairy to the spare fridge and called the engineer.' },
    { home: 'WIL', type: 'HOT_HOLDING', hoursAfterMidnight: 12, value: 68, equipment: 'Bain-marie' },
  ];
  for (const check of checks) {
    await prisma.kitchenCheck.create({
      data: {
        organisationId,
        careHomeId: homes.get(check.home) as string,
        checkType: check.type as never,
        equipment: check.equipment ?? null,
        recordedAt: new Date(today.getTime() + check.hoursAfterMidnight * 3_600_000),
        recordedById: users.get(check.home === 'OAK' ? 'oakfield' : 'willow') as string,
        valueNumber: check.value ?? null,
        passed: check.passed ?? true,
        correctiveAction: check.action ?? null,
      },
    });
  }

  const residents = await prisma.resident.findMany({ where: { organisationId, status: 'ADMITTED' as never }, select: { id: true, careHomeId: true }, orderBy: { createdAt: 'asc' }, take: 25 });
  for (const [index, resident] of residents.entries()) {
    const profile = PROFILES[index % PROFILES.length];
    await prisma.residentDietaryProfile.create({
      data: { organisationId, careHomeId: resident.careHomeId, residentId: resident.id, ...profile, allergens: [...profile.allergens], reviewedAt: new Date(), createdBy },
    });
  }
}
