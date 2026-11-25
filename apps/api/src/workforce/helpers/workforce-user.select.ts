/** The user columns the register needs. */
export const WORKFORCE_USER_SELECT = {
  id: true,
  employeeId: true,
  displayName: true,
  email: true,
  jobTitle: true,
  departmentId: true,
  department: { select: { name: true } },
  employmentStatus: true,
  accountStatus: true,
  reportingManager: { select: { id: true, displayName: true, email: true } },
} as const;
