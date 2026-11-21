import type { PermissionAction, PermissionResource } from '@growthplug-care/shared-types';

export interface RequiredPermission {
  resource: PermissionResource;
  action: PermissionAction;
  scope: 'any' | 'organisation';
}
