import {
  ASSESSMENT_DEFINITIONS,
  type AssessmentWording,
  classifyCareDate,
  scoreAssessment,
  type AssessmentSummary,
  type AssessmentType,
  type CarePlanStatus,
  type CarePlanSummary,
  type CareResidentProfile,
  type CareResidentRef,
  type CareReviewView,
  type ObservationType,
  type ObservationView,
} from '@growthplug-care/shared-types';

export const RESIDENT_REF_INCLUDE = {
  room: { select: { name: true } },
  careHome: { select: { name: true, homeManagerId: true } },
} as const;

export const PLAN_INCLUDE = { resident: { include: RESIDENT_REF_INCLUDE } } as const;
export const ASSESSMENT_INCLUDE = { resident: { include: RESIDENT_REF_INCLUDE } } as const;

export const residentName = (row: { firstName: string; lastName: string }) => `${row.firstName} ${row.lastName}`;

export function toResidentRef(row: any): CareResidentRef {
  return {
    id: row.id,
    reference: row.reference,
    name: residentName(row),
    preferredName: row.preferredName ?? null,
    careHomeId: row.careHomeId,
    careHomeName: row.careHome.name,
    roomName: row.room?.name ?? null,
    status: row.status,
  };
}

export function toResidentProfile(row: any, keyWorkerName: string | null): CareResidentProfile {
  return {
    ...toResidentRef(row),
    dateOfBirth: row.dateOfBirth?.toISOString() ?? null,
    allergies: row.allergies ?? [],
    medicalConditions: row.medicalConditions,
    mobility: row.mobility,
    communicationNeeds: row.communicationNeeds,
    lackOfCapacity: row.lackOfCapacity,
    dolsInPlace: row.dolsInPlace,
    dolsExpiry: row.dolsExpiry?.toISOString() ?? null,
    resuscitationStatus: row.resuscitationStatus,
    keyWorkerName,
  };
}

export function toPlanSummary(row: any, names: Map<string, string>, now = new Date()): CarePlanSummary {
  const inUse = row.status === 'ACTIVE' || row.status === 'UNDER_REVIEW';
  return {
    id: row.id,
    reference: row.reference,
    residentId: row.residentId,
    resident: toResidentRef(row.resident),
    careHomeId: row.careHomeId,
    domain: row.domain,
    title: row.title,
    status: row.status as CarePlanStatus,
    versionNumber: row.versionNumber,
    startDate: row.startDate?.toISOString() ?? null,
    reviewDate: row.reviewDate?.toISOString() ?? null,
    reviewState: inUse ? classifyCareDate(row.reviewDate, now) : 'NONE',
    authorName: names.get(row.authorId) ?? 'Unknown',
    approvedByName: row.approvedById ? names.get(row.approvedById) ?? 'Unknown' : null,
    approvedAt: row.approvedAt?.toISOString() ?? null,
    supersedesId: row.supersedesId,
    updatedAt: row.updatedAt.toISOString(),
  };
}

export function toReviewView(row: any, names: Map<string, string>): CareReviewView {
  return {
    id: row.id,
    reviewedAt: row.reviewedAt.toISOString(),
    reviewerName: names.get(row.reviewerId) ?? 'Unknown',
    outcome: row.outcome,
    notes: row.notes,
    nextReviewAt: row.nextReviewAt?.toISOString() ?? null,
    residentInvolved: row.residentInvolved,
    familyInvolved: row.familyInvolved,
  };
}

/** The stored answers hold the option index per question, and the assessor's notes beside them. */
export function readAnswers(stored: unknown): { answers: Record<string, number>; notes: string | null; wording: AssessmentWording | null } {
  const value = (stored ?? {}) as { answers?: Record<string, number>; notes?: string; wording?: AssessmentWording };
  return { answers: value.answers ?? {}, notes: value.notes ?? null, wording: value.wording ?? null };
}

export function toAssessmentSummary(row: any, names: Map<string, string>, now = new Date()): AssessmentSummary {
  const type = row.type as AssessmentType;
  const definition = ASSESSMENT_DEFINITIONS[type];
  const scored = definition.freeForm ? null : scoreAssessment(definition, readAnswers(row.answers).answers);
  return {
    id: row.id,
    residentId: row.residentId,
    resident: toResidentRef(row.resident),
    careHomeId: row.careHomeId,
    type,
    typeLabel: definition.label,
    assessedAt: row.assessedAt.toISOString(),
    assessorName: names.get(row.assessorId) ?? 'Unknown',
    score: row.score,
    riskLevel: row.riskLevel,
    bandLabel: scored?.bandLabel ?? null,
    outcome: row.outcome,
    nextDueAt: row.nextDueAt?.toISOString() ?? null,
    dueState: classifyCareDate(row.nextDueAt, now),
  };
}

export function toObservationView(row: any): ObservationView {
  return {
    id: row.id,
    residentId: row.residentId,
    type: row.type as ObservationType,
    unit: row.unit,
    recordedAt: row.recordedAt.toISOString(),
    recordedByName: row.recordedByName,
    valueNumber: row.valueNumber,
    valueSecondary: row.valueSecondary,
    valueText: row.valueText,
    note: row.note ?? null,
    categoryName: row.categoryName ?? null,
    isFlagged: row.isFlagged,
    flagReason: row.flagReason,
  };
}
