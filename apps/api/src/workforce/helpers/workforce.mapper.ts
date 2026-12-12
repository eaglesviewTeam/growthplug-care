import type {
  CompetencyView,
  DatedItemState,
  Audience,
  QualificationView,
  RegistrationView,
  StaffReviewKind,
  StaffReviewView,
  TrainingCourseView,
  TrainingRecordView,
  TrainingRequirementView,
  TrainingSourceKind,
  WorkforceRow,
} from '@growthplug-care/shared-types';
import type { AssessedPerson } from '../interfaces/workforce-people.interface';
import type { AssessedRequirement } from '../interfaces/person-assessment.interface';
import { REGISTRATION_DUE_SOON_DAYS } from '../constants/workforce.constants';
import { datedItemState } from './review-schedule.helper';

const iso = (value: Date | null | undefined) => value?.toISOString() ?? null;

export function toRow({ user, placement, assessment }: AssessedPerson): WorkforceRow {
  return {
    id: user.id,
    employeeId: user.employeeId,
    name: user.displayName,
    email: user.email,
    jobTitle: user.jobTitle,
    departmentId: user.departmentId,
    departmentName: user.department?.name ?? null,
    homes: placement.homes,
    employmentStatus: user.employmentStatus,
    manager: user.reportingManager,
    requiredCount: assessment.requiredCount,
    trainingCompliancePercent: assessment.percent,
    expired: assessment.expired,
    expiring: assessment.expiring,
    missing: assessment.missing,
    registrationState: assessment.registrationState,
    nextRegistrationExpiry: iso(assessment.nextRegistrationExpiry),
    competenciesOverdue: assessment.competenciesOverdue + assessment.competenciesNotCompetent,
    supervisionState: assessment.supervisionState,
    appraisalState: assessment.appraisalState,
    nextSupervisionDue: iso(assessment.nextSupervisionDue),
    nextAppraisalDue: iso(assessment.nextAppraisalDue),
    state: assessment.state,
  };
}

export function toRequirementView(entry: AssessedRequirement): TrainingRequirementView {
  return { courseId: entry.course.id, code: entry.course.code, name: entry.course.name, category: entry.course.category, status: entry.status, completedAt: iso(entry.completedAt), expiresAt: iso(entry.expiresAt), recordId: entry.recordId };
}

export function toCourseView(row: { id: string; code: string; name: string; description: string | null; category: string | null; validityMonths: number | null; isMandatory: boolean; audience: unknown; source: string; externalCode: string | null; isActive: boolean }, requiredCount: number): TrainingCourseView {
  return { id: row.id, code: row.code, name: row.name, description: row.description, category: row.category, validityMonths: row.validityMonths, isMandatory: row.isMandatory, audience: (row.audience ?? {}) as Audience, source: row.source as TrainingSourceKind, externalCode: row.externalCode, isActive: row.isActive, requiredCount };
}

export function toRecordView(row: { id: string; courseId: string; completedAt: Date; expiresAt: Date | null; score: number | null; certificateEvidenceId: string | null; externalReference: string | null; source: string; course: { code: string; name: string } }): TrainingRecordView {
  return { id: row.id, courseId: row.courseId, courseCode: row.course.code, courseName: row.course.name, completedAt: row.completedAt.toISOString(), expiresAt: iso(row.expiresAt), score: row.score, certificateEvidenceId: row.certificateEvidenceId, externalReference: row.externalReference, source: row.source as TrainingSourceKind };
}

export function toQualificationView(row: { id: string; title: string; awardingBody: string | null; awardedAt: Date | null; evidenceId: string | null }): QualificationView {
  return { id: row.id, title: row.title, awardingBody: row.awardingBody, awardedAt: iso(row.awardedAt), evidenceId: row.evidenceId };
}

export function toRegistrationView(row: { id: string; body: string; registrationNumber: string; registeredAt: Date | null; expiresAt: Date | null; lastCheckedAt: Date | null }, today: Date): RegistrationView {
  const state: DatedItemState = row.expiresAt ? datedItemState(row.expiresAt, today, REGISTRATION_DUE_SOON_DAYS) : 'OK';
  return { id: row.id, body: row.body, registrationNumber: row.registrationNumber, registeredAt: iso(row.registeredAt), expiresAt: iso(row.expiresAt), lastCheckedAt: iso(row.lastCheckedAt), state };
}

export function toCompetencyView(row: { id: string; competency: string; assessedAt: Date; assessorId: string | null; isCompetent: boolean; nextDueAt: Date | null; notes: string | null }, assessorName: string | null, today: Date): CompetencyView {
  const state: DatedItemState = !row.isCompetent || (row.nextDueAt && row.nextDueAt < today) ? 'OVERDUE' : 'OK';
  return { id: row.id, competency: row.competency, assessedAt: row.assessedAt.toISOString(), assessorId: row.assessorId, assessorName, isCompetent: row.isCompetent, nextDueAt: iso(row.nextDueAt), notes: row.notes, state };
}

export function toReviewView(row: { id: string; type: string; occurredAt: Date; nextDueAt: Date | null; conductedById: string | null; notes: string | null }, conductedByName: string | null): StaffReviewView {
  return { id: row.id, type: row.type as StaffReviewKind, occurredAt: row.occurredAt.toISOString(), nextDueAt: iso(row.nextDueAt), conductedById: row.conductedById, conductedByName, notes: row.notes };
}
