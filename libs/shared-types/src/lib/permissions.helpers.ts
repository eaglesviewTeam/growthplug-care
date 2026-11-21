import type {
  HomeScope,
  PermissionKey,
  ResolvedAccess,
} from './permissions.types';

export function permissionKey(resource: string, action: string): PermissionKey {
  return `${resource}:${action}` as PermissionKey;
}

/** True when the permission is held organisation-wide, or in the given home. */
export function hasPermission(
  access: ResolvedAccess | undefined,
  key: PermissionKey,
  careHomeId?: string | null,
): boolean {
  if (!access) return false;
  if (access.organisation.includes(key)) return true;
  if (careHomeId) return access.homes[careHomeId]?.includes(key) ?? false;
  return Object.values(access.homes).some((keys) => keys.includes(key));
}

/** The homes in which a permission is held. */
export function homeScopeFor(
  access: ResolvedAccess | undefined,
  key: PermissionKey,
): HomeScope {
  if (!access) return { all: false, homeIds: [] };
  if (access.organisation.includes(key)) {
    return { all: true, homeIds: access.allHomeIds };
  }
  const homeIds = Object.entries(access.homes)
    .filter(([, keys]) => keys.includes(key))
    .map(([homeId]) => homeId);
  return { all: false, homeIds };
}
