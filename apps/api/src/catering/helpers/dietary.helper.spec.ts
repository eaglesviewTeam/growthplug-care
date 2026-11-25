import { DIETARY_RESIDENT_SELECT, countSpecialDiets, isSpecialDiet, kitchenName, toDietaryEntry, type DietaryProfileRow, type DietaryResidentRow } from './dietary.helper';

const profile = (over: Partial<DietaryProfileRow> = {}): DietaryProfileRow => ({
  dietType: 'Standard', textureLevel: 'LEVEL_7_REGULAR', fluidLevel: 'LEVEL_0_THIN', allergens: [], likes: null, dislikes: null, supportNeeded: null, isVegetarian: false, isHalal: false, notes: null, reviewedAt: null, ...over,
});

const resident = (over: Partial<DietaryResidentRow> = {}): DietaryResidentRow => ({
  id: 'r1', careHomeId: 'h1', firstName: 'Margaret', lastName: 'Ellis', room: { name: 'Room 4' }, careHome: { name: 'Oakfield House' }, dietaryProfile: profile({ allergens: ['PEANUTS'] }), ...over,
});

describe('kitchenName', () => {
  it('shows a first name and a last initial', () => {
    expect(kitchenName('Margaret', 'Ellis')).toBe('Margaret E.');
    expect(kitchenName(' Tom ', 'okafor')).toBe('Tom O.');
    expect(kitchenName('Cher', '')).toBe('Cher');
  });
});

describe('toDietaryEntry field minimisation', () => {
  it('gives the kitchen only the name, room and diet', () => {
    // A row from a careless query: it carries clinical and identifying fields the view must drop.
    const leaky = { ...resident(), dateOfBirth: new Date('1938-04-02'), nhsNumberEncrypted: 'secret', medicalConditions: 'Dementia', notes: 'Private', lastName: 'Ellis' } as unknown as DietaryResidentRow;
    const entry = toDietaryEntry(leaky);
    expect(Object.keys(entry).sort()).toEqual(['careHomeId', 'careHomeName', 'hasProfile', 'isSpecialDiet', 'name', 'profile', 'residentId', 'room']);
    expect(entry.name).toBe('Margaret E.');
    expect(JSON.stringify(entry)).not.toMatch(/Ellis|1938|secret|Dementia|Private/);
  });
  it('lists only dietary fields in the profile', () => {
    const entry = toDietaryEntry(resident({ dietaryProfile: { ...profile(), residentId: 'r1', organisationId: 'o1' } as DietaryProfileRow }));
    expect(Object.keys(entry.profile ?? {}).sort()).toEqual(['allergens', 'dietType', 'dislikes', 'fluidLevel', 'isHalal', 'isVegetarian', 'likes', 'notes', 'reviewedAt', 'supportNeeded', 'textureLevel']);
  });
  it('marks a resident without a profile', () => {
    expect(toDietaryEntry(resident({ dietaryProfile: null }))).toMatchObject({ hasProfile: false, isSpecialDiet: false, profile: null });
  });
  it('never selects clinical columns from the resident table', () => {
    expect(Object.keys(DIETARY_RESIDENT_SELECT).sort()).toEqual(['careHome', 'careHomeId', 'dietaryProfile', 'firstName', 'id', 'lastName', 'room']);
  });
});

describe('special diets', () => {
  it('treats a standard regular diet as ordinary', () => {
    expect(isSpecialDiet(profile())).toBe(false);
    expect(isSpecialDiet(null)).toBe(false);
  });
  it('flags allergens, modified texture or fluids, vegetarian, halal and other diet types', () => {
    expect(isSpecialDiet(profile({ allergens: ['MILK'] }))).toBe(true);
    expect(isSpecialDiet(profile({ textureLevel: 'LEVEL_4_PUREED' }))).toBe(true);
    expect(isSpecialDiet(profile({ fluidLevel: 'LEVEL_2_MILDLY_THICK' }))).toBe(true);
    expect(isSpecialDiet(profile({ isVegetarian: true }))).toBe(true);
    expect(isSpecialDiet(profile({ isHalal: true }))).toBe(true);
    expect(isSpecialDiet(profile({ dietType: 'Diabetic' }))).toBe(true);
  });
  it('counts them', () => {
    const counts = countSpecialDiets([
      { dietaryProfile: profile({ allergens: ['MILK'], isVegetarian: true }) },
      { dietaryProfile: profile({ textureLevel: 'LEVEL_5_MINCED_MOIST', fluidLevel: 'LEVEL_1_SLIGHTLY_THICK' }) },
      { dietaryProfile: profile() },
      { dietaryProfile: null },
    ]);
    expect(counts).toEqual({ residents: 4, specialDiets: 2, withAllergens: 1, modifiedTexture: 1, thickenedFluids: 1, vegetarian: 1, halal: 0 });
  });
});
