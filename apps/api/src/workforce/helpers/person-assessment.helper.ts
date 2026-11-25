import { trainingCompliancePercent, trainingStatus, type OutstandingItem, type StaffReviewKind, type WorkforceComplianceState } from '@growthplug-care/shared-types';
import { REGISTRATION_DUE_SOON_DAYS } from '../constants/workforce.constants';
import type { AssessedRequirement, PersonAssessment, PersonAssessmentInput } from '../interfaces/person-assessment.interface';
import { requiredCourses } from './required-courses.helper';
import { datedItemState, nextReviewDue, reviewState } from './review-schedule.helper';

function latestOf<T extends { occurredAt: Date }>(rows: T[]): T | undefined {
  return rows.reduce<T | undefined>((best, row) => (!best || row.occurredAt > best.occurredAt ? row : best), undefined);
}

/**
 * Works out where one person stands: which required courses are in date, whether their
 * registration, competencies, supervision and appraisal are current, and what is outstanding.
 */
export function assessPerson(input: PersonAssessmentInput, today: Date): PersonAssessment {
  const requirements: AssessedRequirement[] = requiredCourses(input.courses, input.subject).map((course) => {
    const completions = input.records.filter((record) => record.courseId === course.id);
    const latest = completions.reduce<(typeof completions)[number] | undefined>((best, record) => (!best || record.completedAt > best.completedAt ? record : best), undefined);
    return { course, status: trainingStatus(completions, today), completedAt: latest?.completedAt ?? null, expiresAt: latest?.expiresAt ?? null, recordId: latest?.id ?? null };
  });
  const expired = requirements.filter((entry) => entry.status === 'EXPIRED').length;
  const expiring = requirements.filter((entry) => entry.status === 'EXPIRING').length;
  const missing = requirements.filter((entry) => entry.status === 'MISSING').length;

  const items: OutstandingItem[] = [];
  for (const entry of requirements.filter((candidate) => candidate.status !== 'COMPLIANT')) {
    items.push({ kind: 'TRAINING', label: entry.course.name, courseId: entry.course.id, state: entry.status as 'MISSING' | 'EXPIRED' | 'EXPIRING', dueDate: entry.expiresAt?.toISOString() ?? null });
  }

  const dated = input.registrations.filter((registration) => registration.expiresAt);
  const soonest = dated.reduce<(typeof dated)[number] | undefined>((best, registration) => (!best || (registration.expiresAt as Date) < (best.expiresAt as Date) ? registration : best), undefined);
  const registrationState = soonest ? datedItemState(soonest.expiresAt, today, REGISTRATION_DUE_SOON_DAYS) : input.registrations.length ? 'OK' : 'NOT_RECORDED';
  if (soonest && (registrationState === 'OVERDUE' || registrationState === 'DUE_SOON')) {
    items.push({ kind: 'REGISTRATION', label: `${soonest.body} registration`, state: registrationState === 'OVERDUE' ? 'EXPIRED' : 'EXPIRING', dueDate: soonest.expiresAt?.toISOString() ?? null });
  }

  const latestByCompetency = new Map<string, PersonAssessmentInput['competencies'][number]>();
  for (const entry of input.competencies) {
    const key = entry.competency.trim().toLowerCase();
    const current = latestByCompetency.get(key);
    if (!current || entry.assessedAt > current.assessedAt) latestByCompetency.set(key, entry);
  }
  let competenciesOverdue = 0;
  let competenciesNotCompetent = 0;
  for (const entry of latestByCompetency.values()) {
    if (!entry.isCompetent) {
      competenciesNotCompetent++;
      items.push({ kind: 'COMPETENCY', label: entry.competency, state: 'NOT_COMPETENT', dueDate: entry.nextDueAt?.toISOString() ?? null });
    } else if (entry.nextDueAt && entry.nextDueAt < today) {
      competenciesOverdue++;
      items.push({ kind: 'COMPETENCY', label: entry.competency, state: 'OVERDUE', dueDate: entry.nextDueAt.toISOString() });
    }
  }

  const reviewsOfType = (type: StaffReviewKind) => latestOf(input.reviews.filter((review) => review.type === type));
  const latestSupervision = reviewsOfType('SUPERVISION');
  const latestAppraisal = reviewsOfType('APPRAISAL');
  const supervisionState = reviewState(latestSupervision, today);
  const appraisalState = reviewState(latestAppraisal, today);
  const nextSupervisionDue = nextReviewDue(latestSupervision);
  const nextAppraisalDue = nextReviewDue(latestAppraisal);
  for (const [kind, state, due] of [['SUPERVISION', supervisionState, nextSupervisionDue], ['APPRAISAL', appraisalState, nextAppraisalDue]] as const) {
    if (state === 'OVERDUE') items.push({ kind, label: kind === 'SUPERVISION' ? 'Supervision' : 'Appraisal', state: 'OVERDUE', dueDate: due?.toISOString() ?? null });
    if (state === 'NOT_RECORDED') items.push({ kind, label: kind === 'SUPERVISION' ? 'Supervision' : 'Appraisal', state: 'NOT_RECORDED', dueDate: null });
  }

  let state: WorkforceComplianceState = 'COMPLIANT';
  const attention = expiring > 0 || registrationState === 'DUE_SOON' || [supervisionState, appraisalState].some((value) => value === 'DUE_SOON' || value === 'NOT_RECORDED');
  const failing = expired > 0 || missing > 0 || registrationState === 'OVERDUE' || competenciesOverdue > 0 || competenciesNotCompetent > 0 || supervisionState === 'OVERDUE' || appraisalState === 'OVERDUE';
  if (failing) state = 'NON_COMPLIANT';
  else if (attention) state = 'ATTENTION';

  return {
    requirements,
    requiredCount: requirements.length,
    percent: trainingCompliancePercent(requirements.map((entry) => entry.status)),
    expired,
    expiring,
    missing,
    registrationState,
    nextRegistrationExpiry: soonest?.expiresAt ?? null,
    competenciesOverdue,
    competenciesNotCompetent,
    supervisionState,
    appraisalState,
    nextSupervisionDue,
    nextAppraisalDue,
    items,
    state,
  };
}
