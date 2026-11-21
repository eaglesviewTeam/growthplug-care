import type {
  PERMISSION_ACTIONS,
  RESOURCE_ACTIONS,
} from './permissions.constants';

export type PermissionAction = (typeof PERMISSION_ACTIONS)[number];
export type PermissionResource = keyof typeof RESOURCE_ACTIONS;

/** `resource:action`, for example `compliance:approve`. */
export type PermissionKey = `${PermissionResource}:${PermissionAction}`;

/**
 * The permissions a user holds, resolved from their role assignments.
 * `organisation` applies everywhere; `homes` adds permissions per care home.
 */
export interface ResolvedAccess {
  organisation: PermissionKey[];
  homes: Record<string, PermissionKey[]>;
  /** Every home in the organisation, for users with organisation-wide access. */
  allHomeIds: string[];
}

export interface HomeScope {
  /** True when the permission applies to every home in the organisation. */
  all: boolean;
  homeIds: string[];
}

export interface SystemRoleDefinition {
  key: string;
  name: string;
  description: string;
  permissions: PermissionKey[];
}
