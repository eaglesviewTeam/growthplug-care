import { matchesAudience, type Audience } from '@growthplug-care/shared-types';
import type { AcknowledgementCandidate } from '../interfaces/document-row.interface';

/**
 * Who has to acknowledge a published document. An organisation-wide document with an empty audience
 * asks nobody unless it names allStaff. A home-specific document with an empty audience asks everyone
 * who works in that home, and a named audience is then narrowed to that home.
 */
export function resolveRecipients(
  document: { careHomeId: string | null; audience: Audience | null },
  people: AcknowledgementCandidate[],
): AcknowledgementCandidate[] {
  const audience = document.audience ?? {};
  const named = isNamed(audience);
  return people.filter((person) => {
    if (document.careHomeId && !person.careHomeIds.includes(document.careHomeId)) return false;
    if (!named) return !!document.careHomeId;
    return matchesAudience(audience, person);
  });
}

/** The home a recipient's acknowledgement counts towards: the document's home, else their first. */
export function homeForRecipient(document: { careHomeId: string | null }, person: AcknowledgementCandidate): string | null {
  return document.careHomeId ?? person.careHomeIds[0] ?? null;
}

function isNamed(audience: Audience): boolean {
  return !!(audience.allStaff || audience.jobTitles?.length || audience.departmentIds?.length || audience.roleKeys?.length || audience.careHomeIds?.length);
}

/** The percentage that have acknowledged, or null when nobody was asked. */
export function completionPercent(acknowledged: number, total: number): number | null {
  if (!total) return null;
  return Math.round((acknowledged / total) * 100);
}
