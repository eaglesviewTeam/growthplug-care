import type { MaskedNote } from '../interfaces/care-note.interface';

/** A ten digit NHS number, with or without spaces. */
const NHS_NUMBER = /\b\d{3}[ -]?\d{3}[ -]?\d{4}\b/g;
const escapePattern = (value: string) => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** Swaps the resident's names and anything shaped like an NHS number for placeholders before text leaves the system. */
export function maskNote(note: string, names: { firstName?: string | null; lastName?: string | null; preferredName?: string | null }): MaskedNote {
  const replacements = new Map<string, string>();
  let text = note;
  const entries: Array<[string, string | null | undefined]> = [['[FIRST_NAME]', names.firstName], ['[LAST_NAME]', names.lastName], ['[PREFERRED_NAME]', names.preferredName]];
  for (const [placeholder, name] of entries) {
    const value = name?.trim();
    if (!value || value.length < 2) continue;
    const pattern = new RegExp(`(?<![\\p{L}])${escapePattern(value)}(?![\\p{L}])`, 'giu');
    if (!pattern.test(text)) continue;
    text = text.replace(pattern, placeholder);
    replacements.set(placeholder, value);
  }
  let count = 0;
  text = text.replace(NHS_NUMBER, (match) => {
    const placeholder = `[NUMBER_${++count}]`;
    replacements.set(placeholder, match);
    return placeholder;
  });
  return { text, replacements };
}

export function unmaskNote(text: string, replacements: MaskedNote['replacements']): string {
  return [...replacements].reduce((result, [placeholder, original]) => result.split(placeholder).join(original), text);
}

/** True when the suggestion holds a figure the carer never wrote, such as a changed dose or time. */
export function introducesFigures(original: string, suggestion: string): boolean {
  const figures = (value: string) => value.match(/\d+(?:\.\d+)?/g) ?? [];
  const known = new Set(figures(original));
  return figures(suggestion).some((figure) => !known.has(figure));
}
