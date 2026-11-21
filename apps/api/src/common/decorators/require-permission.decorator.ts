import { SetMetadata } from '@nestjs/common';
import type { PermissionAction, PermissionResource } from '@growthplug-care/shared-types';
import { PERMISSION_KEY } from '../constants/metadata-keys.constant';
import type { RequiredPermission } from '../interfaces/required-permission.interface';

/**
 * `any` passes when the permission is held in at least one home (the service then
 * narrows to the user's homes). `organisation` needs it held organisation-wide,
 * for settings that affect everyone.
 */
export const RequirePermission = (
  resource: PermissionResource,
  action: PermissionAction,
  scope: RequiredPermission['scope'] = 'any',
) => SetMetadata(PERMISSION_KEY, { resource, action, scope } satisfies RequiredPermission);
