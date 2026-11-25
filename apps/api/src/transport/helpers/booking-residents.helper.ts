import type { BookingResidentView } from '@growthplug-care/shared-types';

export interface MinimisedResidents {
  residentCount: number;
  /** Null when the viewer may not see residents, so the names never leave the server. */
  residents: BookingResidentView[] | null;
}

/**
 * A booking always shows how many residents are travelling. It names them only to people who
 * may see residents for that home, and only the ones still found in that home.
 */
export function minimiseResidents(residentIds: string[], canSeeResidents: boolean, namesById: Map<string, string>): MinimisedResidents {
  const residentCount = residentIds.length;
  if (!canSeeResidents) return { residentCount, residents: null };
  return { residentCount, residents: residentIds.flatMap((id) => (namesById.has(id) ? [{ id, name: namesById.get(id) as string }] : [])) };
}
