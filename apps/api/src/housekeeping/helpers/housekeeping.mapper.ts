import type {
  CleaningCheckResultItem,
  CleaningCheckState,
  CleaningCheckSummary,
  CleaningChecklistItem,
  CleaningScheduleView,
  IpcAuditView,
  IpcOutbreakSummary,
  OutbreakStatus,
  OutbreakType,
} from '@growthplug-care/shared-types';
import { authorityReportingExpected } from './outbreak-workflow.helper';

export const SCHEDULE_INCLUDE = { careHome: { select: { name: true } } } as const;
export const CHECK_INCLUDE = { careHome: { select: { name: true } }, schedule: { select: { title: true, assigneeId: true } } } as const;
export const OUTBREAK_INCLUDE = { careHome: { select: { name: true } } } as const;

type Names = Map<string, string>;
const iso = (value: Date | null) => value?.toISOString() ?? null;

export function toChecklist(value: unknown): CleaningChecklistItem[] {
  return Array.isArray(value) ? (value as CleaningChecklistItem[]) : [];
}

export function toResults(value: unknown): CleaningCheckResultItem[] {
  return Array.isArray(value) ? (value as CleaningCheckResultItem[]) : [];
}

export function toScheduleView(row: any, names: Names): CleaningScheduleView {
  return {
    id: row.id,
    careHomeId: row.careHomeId,
    careHomeName: row.careHome.name,
    area: row.area,
    title: row.title,
    frequencyDays: row.frequencyDays,
    checklist: toChecklist(row.checklist),
    assigneeId: row.assigneeId,
    assigneeName: row.assigneeId ? (names.get(row.assigneeId) ?? null) : null,
    nextDueAt: row.nextDueAt.toISOString(),
    isActive: row.isActive,
  };
}

/** Overdue is never stored: a check that has not been done and was due before today is overdue. */
export function checkState(row: { completedAt: Date | null; verifiedAt: Date | null; scheduledFor: Date }, today: Date): CleaningCheckState {
  if (row.verifiedAt) return 'VERIFIED';
  if (row.completedAt) return 'COMPLETED';
  return row.scheduledFor.getTime() < today.getTime() ? 'OVERDUE' : 'SCHEDULED';
}

export function toCheckSummary(row: any, names: Names, today: Date): CleaningCheckSummary {
  const assigneeId: string | null = row.schedule?.assigneeId ?? null;
  return {
    id: row.id,
    careHomeId: row.careHomeId,
    careHomeName: row.careHome.name,
    scheduleId: row.scheduleId,
    scheduleTitle: row.schedule?.title ?? null,
    area: row.area,
    scheduledFor: row.scheduledFor.toISOString(),
    state: checkState(row, today),
    isSpotCheck: row.isSpotCheck,
    assigneeId,
    assigneeName: assigneeId ? (names.get(assigneeId) ?? null) : null,
    completedAt: iso(row.completedAt),
    completedByName: row.completedById ? (names.get(row.completedById) ?? null) : null,
    score: row.score,
    passed: row.completedAt ? row.passed : null,
    verifiedAt: iso(row.verifiedAt),
  };
}

export function toOutbreakSummary(row: any, names: Names): IpcOutbreakSummary {
  return {
    id: row.id,
    reference: row.reference,
    careHomeId: row.careHomeId,
    careHomeName: row.careHome.name,
    type: row.type as OutbreakType,
    status: row.status as OutbreakStatus,
    title: row.title,
    area: row.area,
    startedAt: row.startedAt.toISOString(),
    residentsAffected: row.residentsAffected,
    staffAffected: row.staffAffected,
    isolationInPlace: row.isolationInPlace,
    leadName: row.leadId ? (names.get(row.leadId) ?? null) : null,
    reportedToAuthorityAt: iso(row.reportedToAuthorityAt),
    authorityReportingExpected: authorityReportingExpected(row.status, row.reportedToAuthorityAt),
  };
}

export function toIpcAuditView(row: any, names: Names, isOverdue: boolean): IpcAuditView {
  return {
    id: row.id,
    careHomeId: row.careHomeId,
    careHomeName: row.careHome.name,
    area: row.area,
    auditedAt: row.auditedAt.toISOString(),
    auditorName: names.get(row.auditorId) ?? null,
    handHygieneScore: row.handHygieneScore,
    ppeScore: row.ppeScore,
    environmentScore: row.environmentScore,
    overallScore: row.overallScore,
    findings: row.findings,
    nextDueAt: iso(row.nextDueAt),
    isOverdue,
  };
}
