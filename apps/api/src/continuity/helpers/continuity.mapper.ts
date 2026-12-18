import type {
  DrillPerson,
  ContinuityContactView,
  ContinuityPlanStatus,
  ContinuityPlanSummary,
  ContinuityPlanType,
  PreparednessCheckSummary,
  PreparednessCheckType,
  PreparednessRecordView,
} from '@growthplug-care/shared-types';
import { CHECK_DUE_SOON_DAYS, PLAN_DUE_SOON_DAYS } from '../constants/continuity.constants';
import { dueState, testState } from './continuity-due.helper';

export const PLAN_INCLUDE = { careHome: { select: { name: true } } } as const;
export const CHECK_INCLUDE = { careHome: { select: { name: true } } } as const;

export function toContact(row: { id: string; name: string; role: string | null; phone: string; email: string | null; priority: number }): ContinuityContactView {
  return { id: row.id, name: row.name, role: row.role, phone: row.phone, email: row.email, priority: row.priority };
}

export function toPlanSummary(row: any, ownerNames: Map<string, string>, now = new Date()): ContinuityPlanSummary {
  const active = row.status === 'ACTIVE';
  return {
    id: row.id,
    reference: row.reference,
    type: row.type as ContinuityPlanType,
    title: row.title,
    careHomeId: row.careHomeId ?? null,
    careHomeName: row.careHome?.name ?? null,
    ownerId: row.ownerId,
    ownerName: ownerNames.get(row.ownerId) ?? 'Unknown',
    status: row.status as ContinuityPlanStatus,
    versionNumber: row.versionNumber,
    lastTestedAt: row.lastTestedAt?.toISOString() ?? null,
    nextTestDue: row.nextTestDue?.toISOString() ?? null,
    reviewDate: row.reviewDate?.toISOString() ?? null,
    // Dates only matter for a plan that is live.
    testState: active ? testState(row.lastTestedAt, row.nextTestDue, now, PLAN_DUE_SOON_DAYS) : 'NOT_SET',
    reviewState: active ? dueState(row.reviewDate, now, PLAN_DUE_SOON_DAYS) : 'NOT_SET',
  };
}

export function toCheckSummary(row: any, assigneeNames: Map<string, string>, lastOutcome: 'PASS' | 'FAIL' | null, now = new Date()): PreparednessCheckSummary {
  return {
    id: row.id,
    careHomeId: row.careHomeId,
    careHomeName: row.careHome.name,
    checkType: row.checkType as PreparednessCheckType,
    title: row.title,
    frequencyDays: row.frequencyDays,
    steps: row.steps ?? null,
    nextDueAt: row.nextDueAt.toISOString(),
    lastCompletedAt: row.lastCompletedAt?.toISOString() ?? null,
    lastOutcome,
    assigneeId: row.assigneeId,
    assigneeName: row.assigneeId ? (assigneeNames.get(row.assigneeId) ?? null) : null,
    isActive: row.isActive,
    state: row.isActive ? dueState(row.nextDueAt, now, CHECK_DUE_SOON_DAYS) : 'NOT_SET',
  };
}

export function toRecord(row: any, names: Map<string, string>, people: Map<string, DrillPerson> = new Map()): PreparednessRecordView {
  const attendance: Array<{ userId: string; attended: boolean }> = row.attendance ?? [];
  const person = (entry: { userId: string }): DrillPerson => people.get(entry.userId) ?? { id: entry.userId, name: 'Former colleague', jobTitle: null };
  return {
    id: row.id,
    performedAt: row.performedAt.toISOString(),
    performedByName: names.get(row.performedById) ?? 'Unknown',
    outcome: row.outcome,
    notes: row.notes,
    issues: row.issues,
    participants: row.participants,
    attended: attendance.filter((entry) => entry.attended).map(person),
    absent: attendance.filter((entry) => !entry.attended).map(person),
  };
}
