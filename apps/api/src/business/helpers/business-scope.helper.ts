import { hasPermission, homeScopeFor, type PermissionKey, type RequestUser } from '@growthplug-care/shared-types';

/**
 * Where-clause fragment for records that belong to a home or, with no home, to the whole organisation.
 * Organisation-wide records are only visible to people holding the permission organisation-wide.
 */
export function homeOrOrganisationWhere(user: RequestUser, key: PermissionKey, field = 'careHomeId'): object {
  const scope = homeScopeFor(user.access, key);
  if (scope.all) return {};
  return { [field]: { in: scope.homeIds } };
}

/** True when the person holds the permission for the record: in its home, or organisation-wide when it has none. */
export function canActOn(user: RequestUser, key: PermissionKey, careHomeId: string | null): boolean {
  return careHomeId ? hasPermission(user.access, key, careHomeId) : user.access.organisation.includes(key);
}
