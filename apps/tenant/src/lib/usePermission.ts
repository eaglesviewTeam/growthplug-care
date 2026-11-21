import { hasPermission, type PermissionKey } from '@growthplug-care/shared-types';
import { useAuthStore } from '../store/auth.store';

/** True when the signed-in user holds the permission, in the given home or anywhere. */
export function usePermission(key: PermissionKey, careHomeId?: string | null): boolean {
  const access = useAuthStore((state) => state.profile?.access);
  return hasPermission(access, key, careHomeId ?? undefined);
}

/** True only when held organisation-wide, for settings that affect everyone. */
export function useOrganisationPermission(key: PermissionKey): boolean {
  const access = useAuthStore((state) => state.profile?.access);
  return !!access?.organisation.includes(key);
}
