import type { EmploymentStatus, WorkforceHomeRef } from '@growthplug-care/shared-types';
import type { PersonAssessment } from './person-assessment.interface';

/** Where a person works and which roles they hold. Organisation-wide roles add no home. */
export interface PersonPlacement {
  homes: WorkforceHomeRef[];
  roleKeys: string[];
}

export interface WorkforceUserRow {
  id: string;
  employeeId: string | null;
  displayName: string;
  email: string;
  jobTitle: string | null;
  departmentId: string | null;
  department: { name: string } | null;
  employmentStatus: EmploymentStatus;
  accountStatus: string;
  reportingManager: { id: string; displayName: string; email: string } | null;
}

export interface AssessedPerson {
  user: WorkforceUserRow;
  placement: PersonPlacement;
  assessment: PersonAssessment;
}
