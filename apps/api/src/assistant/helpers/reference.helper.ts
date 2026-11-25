import type { AssistantReference, AssistantReferenceType } from '@growthplug-care/shared-types';
import { MAX_REFERENCES } from '../constants/assistant.constants';

const LINKS: Record<AssistantReferenceType, (id: string, reference: string) => string> = {
  DOCUMENT: (id) => `/documents/detail/?id=${id}`,
  REQUIREMENT: (_id, reference) => `/compliance/?search=${encodeURIComponent(reference)}`,
  AUDIT: (id) => `/audits/detail/?id=${id}`,
  ACTION: (id) => `/actions/detail/?id=${id}`,
  REGISTER: (id) => id,
};

export function buildReference(type: AssistantReferenceType, id: string, reference: string, title: string): AssistantReference {
  return { type, id, reference, title, link: LINKS[type](id, reference) };
}

/** Removes repeats (same type and id) and caps the list, keeping the first sighting's order. */
export function mergeReferences(references: AssistantReference[], limit = MAX_REFERENCES): AssistantReference[] {
  const seen = new Set<string>();
  const merged: AssistantReference[] = [];
  for (const reference of references) {
    const key = `${reference.type}:${reference.id}`;
    if (seen.has(key)) continue;
    seen.add(key);
    merged.push(reference);
    if (merged.length >= limit) break;
  }
  return merged;
}

/**
 * The references the answer actually cites (its reference code appears in the text). When the
 * answer cites none, every record consulted is listed so the person can still check the sources.
 */
export function selectCitedReferences(answer: string, consulted: AssistantReference[]): AssistantReference[] {
  const merged = mergeReferences(consulted);
  const text = answer.toLowerCase();
  const cited = merged.filter((reference) => reference.type !== 'REGISTER' && text.includes(reference.reference.toLowerCase()));
  return cited.length ? cited : merged;
}
