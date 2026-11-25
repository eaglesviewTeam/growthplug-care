import { hasPermission, type PermissionKey, type RequestUser } from '@growthplug-care/shared-types';

/** An asset with no home belongs to the whole organisation, so only organisation-wide permissions apply to it. */
export function canInAssetHome(user: Pick<RequestUser, 'access'>, key: PermissionKey, careHomeId: string | null): boolean {
  return careHomeId ? hasPermission(user.access, key, careHomeId) : user.access.organisation.includes(key);
}
