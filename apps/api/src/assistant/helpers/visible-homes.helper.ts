import { homeScopeFor, type PermissionKey, type ResolvedAccess } from '@growthplug-care/shared-types';

/** The care homes in which the person holds a permission, optionally narrowed to the one they asked about. */
export function visibleHomeIds(access: ResolvedAccess, key: PermissionKey, careHomeId?: string): string[] {
  const scope = homeScopeFor(access, key);
  const homeIds = scope.all ? access.allHomeIds : scope.homeIds;
  return careHomeId ? homeIds.filter((id) => id === careHomeId) : homeIds;
}
