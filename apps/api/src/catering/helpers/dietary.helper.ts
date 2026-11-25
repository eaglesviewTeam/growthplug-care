import type { Prisma } from '@growthplug-care/db';
import type { DietaryEntryView, DietaryProfileView, FluidLevel, SpecialDietCounts, TextureLevel } from '@growthplug-care/shared-types';

/** The only fields about a resident the kitchen ever receives. The query selects just these too. */
export interface DietaryResidentRow {
  id: string;
  careHomeId: string;
  firstName: string;
  lastName: string;
  room: { name: string } | null;
  careHome: { name: string };
  dietaryProfile: DietaryProfileRow | null;
}

export interface DietaryProfileRow {
  dietType: string | null;
  textureLevel: string | null;
  fluidLevel: string | null;
  allergens: string[];
  likes: string | null;
  dislikes: string | null;
  supportNeeded: string | null;
  isVegetarian: boolean;
  isHalal: boolean;
  notes: string | null;
  reviewedAt: Date | null;
}

/** Prisma select for the resident columns above. Anything not listed (date of birth, NHS number, conditions) is never read. */
export const DIETARY_RESIDENT_SELECT = {
  id: true,
  careHomeId: true,
  firstName: true,
  lastName: true,
  room: { select: { name: true } },
  careHome: { select: { name: true } },
  dietaryProfile: {
    select: { dietType: true, textureLevel: true, fluidLevel: true, allergens: true, likes: true, dislikes: true, supportNeeded: true, isVegetarian: true, isHalal: true, notes: true, reviewedAt: true },
  },
} as const;

/** "Mary Smith" is shown as "Mary S." */
export function kitchenName(firstName: string, lastName: string): string {
  const initial = lastName.trim().charAt(0).toUpperCase();
  return initial ? `${firstName.trim()} ${initial}.` : firstName.trim();
}

export function isSpecialDiet(profile: Pick<DietaryProfileRow, 'dietType' | 'textureLevel' | 'fluidLevel' | 'allergens' | 'isVegetarian' | 'isHalal'> | null): boolean {
  if (!profile) return false;
  return (
    profile.allergens.length > 0 ||
    (!!profile.textureLevel && profile.textureLevel !== 'LEVEL_7_REGULAR') ||
    (!!profile.fluidLevel && profile.fluidLevel !== 'LEVEL_0_THIN') ||
    profile.isVegetarian ||
    profile.isHalal ||
    (!!profile.dietType && profile.dietType !== 'Standard')
  );
}

export function toProfileView(profile: DietaryProfileRow): DietaryProfileView {
  return {
    dietType: profile.dietType,
    textureLevel: profile.textureLevel as TextureLevel | null,
    fluidLevel: profile.fluidLevel as FluidLevel | null,
    allergens: profile.allergens,
    likes: profile.likes,
    dislikes: profile.dislikes,
    supportNeeded: profile.supportNeeded,
    isVegetarian: profile.isVegetarian,
    isHalal: profile.isHalal,
    notes: profile.notes,
    reviewedAt: profile.reviewedAt?.toISOString() ?? null,
  };
}

/** Builds the kitchen's view by naming each field, so a column added to the row later cannot leak through. */
export function toDietaryEntry(row: DietaryResidentRow): DietaryEntryView {
  return {
    residentId: row.id,
    careHomeId: row.careHomeId,
    careHomeName: row.careHome.name,
    name: kitchenName(row.firstName, row.lastName),
    room: row.room?.name ?? null,
    hasProfile: !!row.dietaryProfile,
    isSpecialDiet: isSpecialDiet(row.dietaryProfile),
    profile: row.dietaryProfile ? toProfileView(row.dietaryProfile) : null,
  };
}

export function countSpecialDiets(rows: Array<Pick<DietaryResidentRow, 'dietaryProfile'>>): SpecialDietCounts {
  const counts: SpecialDietCounts = { residents: rows.length, specialDiets: 0, withAllergens: 0, modifiedTexture: 0, thickenedFluids: 0, vegetarian: 0, halal: 0 };
  for (const { dietaryProfile: profile } of rows) {
    if (!profile) continue;
    if (isSpecialDiet(profile)) counts.specialDiets++;
    if (profile.allergens.length) counts.withAllergens++;
    if (profile.textureLevel && profile.textureLevel !== 'LEVEL_7_REGULAR') counts.modifiedTexture++;
    if (profile.fluidLevel && profile.fluidLevel !== 'LEVEL_0_THIN') counts.thickenedFluids++;
    if (profile.isVegetarian) counts.vegetarian++;
    if (profile.isHalal) counts.halal++;
  }
  return counts;
}

/** Prisma filter for a dietary profile that needs special catering. Mirrors isSpecialDiet. */
export const SPECIAL_DIET_PROFILE_FILTER: Prisma.ResidentDietaryProfileWhereInput = {
  OR: [
    { allergens: { isEmpty: false } },
    { textureLevel: { not: 'LEVEL_7_REGULAR' } },
    { fluidLevel: { not: 'LEVEL_0_THIN' } },
    { isVegetarian: true },
    { isHalal: true },
    { dietType: { not: 'Standard' } },
  ],
};
