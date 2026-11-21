import type {
  AccountStatus,
  EmploymentStatus,
  ScopeType,
} from './enums.types';
import type { PermissionKey } from './permissions.types';

export interface RoleView {
  id: string;
  key: string;
  name: string;
  description: string | null;
  isSystem: boolean;
  permissions: PermissionKey[];
  userCount?: number;
}

export interface RoleAssignmentView {
  id: string;
  roleId: string;
  roleName: string;
  scopeType: ScopeType;
  regionId: string | null;
  regionName: string | null;
  careHomeId: string | null;
  careHomeName: string | null;
  readOnly: boolean;
  expiresAt: string | null;
}

export interface UserView {
  id: string;
  organisationId: string;
  firstName: string;
  middleName: string | null;
  lastName: string;
  displayName: string;
  email: string;
  phone: string | null;
  employeeId: string | null;
  jobTitle: string | null;
  departmentId: string | null;
  department: { id: string; name: string } | null;
  reportingManagerId: string | null;
  reportingManager: { id: string; displayName: string } | null;
  employmentStatus: EmploymentStatus;
  accountStatus: AccountStatus;
  profileImageUrl: string | null;
  mfaEnabled: boolean;
  lastLoginAt: string | null;
  activatedAt: string | null;
  createdAt: string;
  assignments?: RoleAssignmentView[];
}

export interface SessionView {
  id: string;
  userAgent: string | null;
  ipAddress: string | null;
  lastSeenAt: string;
  createdAt: string;
  current: boolean;
}
