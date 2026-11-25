import { homeScopeFor, type RequestUser } from '@growthplug-care/shared-types';

/** Every home the user holds procurement rights in, for the stats endpoint. */
export function requestHomeIds(user: RequestUser): string[] {
  const ids = new Set<string>();
  for (const key of ['procurement:view', 'procurement:approve'] as const) {
    for (const id of homeScopeFor(user.access, key).homeIds) ids.add(id);
  }
  return [...ids];
}
