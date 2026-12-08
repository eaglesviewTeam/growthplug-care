import { hasPermission, type ResolvedAccess } from '@growthplug-care/shared-types';

/** Homes where the person delivers care without managing it. */
export function restrictedHomeIds(access: ResolvedAccess): string[] {
  const homeIds = [...new Set([...access.allHomeIds, ...Object.keys(access.homes)])];
  return homeIds.filter((homeId) => hasPermission(access, 'clinical:create', homeId) && !hasPermission(access, 'clinical:edit', homeId) && !hasPermission(access, 'clinical:approve', homeId));
}
