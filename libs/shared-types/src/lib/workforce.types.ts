import type { Audience, AudienceSubject } from './audience.helpers';
import type { EmploymentStatus } from './enums.types';
import type { PersonSummary } from './organisation.types';
import type { TrainingStatus } from './training-compliance.helpers';

export type { Audience, AudienceSubject };

export const TRAINING_SOURCES = ['MANUAL', 'BUDLEARN', 'IMPORT'] as const;
export type TrainingSourceKind = (typeof TRAINING_SOURCES)[number];

export const STAFF_REVIEW_TYPES = ['SUPERVISION', 'APPRAISAL'] as const;
export type StaffReviewKind = (typeof STAFF_REVIEW_TYPES)[number];

export const REGISTRATION_BODIES = ['NMC', 'GMC', 'HCPC', 'General Social Care Council', 'Care Quality Commission', 'Other'] as const;

/** How well a person keeps up with what is asked of them. */
export const WORKFORCE_COMPLIANCE_STATES = ['COMPLIANT', 'ATTENTION', 'NON_COMPLIANT'] as const;
export type WorkforceComplianceState = (typeof WORKFORCE_COMPLIANCE_STATES)[number];

/** Used for registrations, supervision and appraisal dates. */
export const DATED_ITEM_STATES = ['NOT_RECORDED', 'OK', 'DUE_SOON', 'OVERDUE'] as const;
export type DatedItemState = (typeof DATED_ITEM_STATES)[number];

export const OUTSTANDING_KINDS = ['TRAINING', 'REGISTRATION', 'COMPETENCY', 'SUPERVISION', 'APPRAISAL'] as const;
export type OutstandingKind = (typeof OUTSTANDING_KINDS)[number];

export interface TrainingCourseView {
  id: string;
  code: string;
  name: string;
  description: string | null;
  category: string | null;
  validityMonths: number | null;
  isMandatory: boolean;
  audience: Audience;
  source: TrainingSourceKind;
  externalCode: string | null;
  isActive: boolean;
  /** People the course currently applies to. */
  requiredCount: number;
}

export interface TrainingRequirementView {
  courseId: string;
  code: string;
  name: string;
  category: string | null;
  status: TrainingStatus;
  completedAt: string | null;
  expiresAt: string | null;
  recordId: string | null;
}

export interface TrainingRecordView {
  id: string;
  courseId: string;
  courseCode: string;
  courseName: string;
  completedAt: string;
  expiresAt: string | null;
  score: number | null;
  certificateEvidenceId: string | null;
  externalReference: string | null;
  source: TrainingSourceKind;
}

export interface QualificationView {
  id: string;
  title: string;
  awardingBody: string | null;
  awardedAt: string | null;
  evidenceId: string | null;
}

export interface RegistrationView {
  id: string;
  body: string;
  registrationNumber: string;
  registeredAt: string | null;
  expiresAt: string | null;
  lastCheckedAt: string | null;
  state: DatedItemState;
}

export interface CompetencyView {
  id: string;
  competency: string;
  assessedAt: string;
  assessorId: string | null;
  assessorName: string | null;
  isCompetent: boolean;
  nextDueAt: string | null;
  notes: string | null;
  state: DatedItemState;
}

export interface StaffReviewView {
  id: string;
  type: StaffReviewKind;
  occurredAt: string;
  nextDueAt: string | null;
  conductedById: string | null;
  conductedByName: string | null;
  notes: string | null;
}

export interface WorkforceHomeRef {
  id: string;
  name: string;
}

/** One person's absence over the last year and when they last did the wellbeing check-in. */
export interface StaffWellbeingRow {
  userId: string;
  name: string;
  jobTitle: string | null;
  sicknessEpisodes: number;
  absenceDays: number;
  lastAbsenceEndedOn: string | null;
  lastCheckInAt: string | null;
  /** Three or more sickness absences in the year, or none recorded for a wellbeing check-in in a long time. */
  needsAttention: boolean;
}

/** One row of the workforce register. */
export interface WorkforceRow {
  id: string;
  employeeId: string | null;
  name: string;
  email: string;
  jobTitle: string | null;
  departmentId: string | null;
  departmentName: string | null;
  homes: WorkforceHomeRef[];
  employmentStatus: EmploymentStatus;
  manager: PersonSummary | null;
  requiredCount: number;
  trainingCompliancePercent: number;
  expired: number;
  expiring: number;
  missing: number;
  registrationState: DatedItemState;
  nextRegistrationExpiry: string | null;
  competenciesOverdue: number;
  supervisionState: DatedItemState;
  appraisalState: DatedItemState;
  nextSupervisionDue: string | null;
  nextAppraisalDue: string | null;
  state: WorkforceComplianceState;
}

export interface WorkforceDetail extends WorkforceRow {
  requirements: TrainingRequirementView[];
  records: TrainingRecordView[];
  qualifications: QualificationView[];
  registrations: RegistrationView[];
  competencies: CompetencyView[];
  reviews: StaffReviewView[];
  nextSupervisionDue: string | null;
  nextAppraisalDue: string | null;
  permissions: { canRecord: boolean; canEdit: boolean };
}

export interface MyTraining {
  percent: number;
  requirements: TrainingRequirementView[];
  records: TrainingRecordView[];
  registrations: RegistrationView[];
  nextSupervisionDue: string | null;
  nextAppraisalDue: string | null;
}

export interface OutstandingItem {
  kind: OutstandingKind;
  label: string;
  /** Set for training items, so a list can be narrowed to one course. */
  courseId?: string;
  state: 'MISSING' | 'EXPIRED' | 'EXPIRING' | 'OVERDUE' | 'NOT_RECORDED' | 'NOT_COMPETENT';
  dueDate: string | null;
}

export interface OutstandingRow {
  id: string;
  name: string;
  jobTitle: string | null;
  employeeId: string | null;
  homes: WorkforceHomeRef[];
  manager: PersonSummary | null;
  items: OutstandingItem[];
}

export interface WorkforceHomeSummary {
  careHomeId: string;
  careHomeName: string;
  staffCount: number;
  trainingCompliancePercent: number;
  expired: number;
  missing: number;
}

export interface WorkforceCourseSummary {
  courseId: string;
  code: string;
  name: string;
  required: number;
  compliant: number;
  expiring: number;
  expired: number;
  missing: number;
  percent: number;
}

export interface WorkforceSummary {
  byHome: WorkforceHomeSummary[];
  byCourse: WorkforceCourseSummary[];
}

export interface WorkforceStats {
  staffCount: number;
  trainingCompliancePercent: number;
  expired: number;
  expiring: number;
  missing: number;
  registrationsExpiring: number;
  reviewsOverdue: number;
}

export interface TrainingSyncResult {
  configured: boolean;
  created: number;
  updated: number;
  skipped: number;
}
