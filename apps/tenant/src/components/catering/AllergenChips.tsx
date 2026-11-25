import { ALLERGEN_LABELS, DIETARY_TAG_LABELS, type Allergen, type DietaryTag } from '@growthplug-care/shared-types';

/** Allergens as words, never colour alone, so the kitchen can read them at a glance. Free text is shown as typed. */
export function AllergenChips({ allergens, empty = 'None recorded' }: { allergens: string[]; empty?: string }) {
  if (!allergens.length) return <span className="muted small-text">{empty}</span>;
  return (
    <span className="row" style={{ gap: '.3rem', flexWrap: 'wrap' }}>
      {allergens.map((value) => <span key={value} className="badge r" style={{ whiteSpace: 'normal' }}>{ALLERGEN_LABELS[value as Allergen] ?? value}</span>)}
    </span>
  );
}

export function TagChips({ tags }: { tags: DietaryTag[] }) {
  if (!tags.length) return null;
  return (
    <span className="row" style={{ gap: '.3rem', flexWrap: 'wrap' }}>
      {tags.map((tag) => <span key={tag} className="badge g" style={{ whiteSpace: 'normal' }}>{DIETARY_TAG_LABELS[tag]}</span>)}
    </span>
  );
}
