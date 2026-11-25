import type { Audience, AudienceSubject, DatedItemState, OutstandingItem, StaffReviewKind, TrainingStatus, WorkforceComplianceState } from '@growthplug-care/shared-types';

export interface AssessableCourse {
  id: string;
  code: string;
  name: string;
  category: string | null;
  audience: Audience;
  isActive: boolean;
  isMandatory: boolean;
}

export interface AssessableRecord {
  id: string;
  courseId: string;
  completedAt: Date;
  expiresAt: Date | null;
}

export interface PersonAssessmentInput {
  courses: AssessableCourse[];
  subject: AudienceSubject;
  records: AssessableRecord[];
  registrations: Array<{ body: string; expiresAt: Date | null }>;
  competencies: Array<{ competency: string; assessedAt: Date; isCompetent: boolean; nextDueAt: Date | null }>;
  reviews: Array<{ type: StaffReviewKind; occurredAt: Date; nextDueAt: Date | null }>;
}

export interface AssessedRequirement {
  course: AssessableCourse;
  status: TrainingStatus;
  completedAt: Date | null;
  expiresAt: Date | null;
  recordId: string | null;
}

export interface PersonAssessment {
  requirements: AssessedRequirement[];
  requiredCount: number;
  percent: number;
  expired: number;
  expiring: number;
  missing: number;
  registrationState: DatedItemState;
  nextRegistrationExpiry: Date | null;
  competenciesOverdue: number;
  competenciesNotCompetent: number;
  supervisionState: DatedItemState;
  appraisalState: DatedItemState;
  nextSupervisionDue: Date | null;
  nextAppraisalDue: Date | null;
  items: OutstandingItem[];
  state: WorkforceComplianceState;
}
