import type { RoleAssignmentView, UserView } from '@growthplug-care/shared-types';

export const USER_INCLUDE = {
  department: { select: { id: true, name: true } },
  reportingManager: { select: { id: true, displayName: true } },
  assignments: {
    where: { deletedAt: null },
    include: { role: { select: { name: true } }, careHome: { select: { name: true } } },
  },
} as const;

export function toUserView(row: any, regionNames: Map<string, string> = new Map()): UserView {
  const assignments: RoleAssignmentView[] = (row.assignments ?? []).map((assignment: any) => ({
    id: assignment.id,
    roleId: assignment.roleId,
    roleName: assignment.role.name,
    scopeType: assignment.scopeType,
    regionId: assignment.regionId,
    regionName: assignment.regionId ? (regionNames.get(assignment.regionId) ?? null) : null,
    careHomeId: assignment.careHomeId,
    careHomeName: assignment.careHome?.name ?? null,
    readOnly: assignment.readOnly,
    expiresAt: assignment.expiresAt?.toISOString() ?? null,
  }));
  return {
    id: row.id,
    organisationId: row.organisationId,
    firstName: row.firstName,
    middleName: row.middleName,
    lastName: row.lastName,
    displayName: row.displayName,
    email: row.email,
    phone: row.phone,
    employeeId: row.employeeId,
    jobTitle: row.jobTitle,
    departmentId: row.departmentId,
    department: row.department ?? null,
    reportingManagerId: row.reportingManagerId,
    reportingManager: row.reportingManager ?? null,
    employmentStatus: row.employmentStatus,
    accountStatus: row.accountStatus,
    profileImageUrl: row.profileImageUrl ? `/users/${row.id}/avatar` : null,
    mfaEnabled: row.mfaEnabled,
    lastLoginAt: row.lastLoginAt?.toISOString() ?? null,
    activatedAt: row.activatedAt?.toISOString() ?? null,
    createdAt: row.createdAt.toISOString(),
    assignments,
  };
}
