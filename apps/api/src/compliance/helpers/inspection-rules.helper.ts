import { hasPermission, type InspectionRecurrence, type RequestUser } from '@growthplug-care/shared-types';

/** The fields of an inspection the workflow rules look at. */
export interface InspectionAccessRow {
  status: string;
  type: string;
  careHomeId: string;
  leadId: string;
  memberIds: string[];
  reviewerId: string | null;
  approverId: string | null;
  submittedById: string | null;
}

const isTeam = (user: RequestUser, row: InspectionAccessRow) => row.leadId === user.id || row.memberIds.includes(user.id);

/** The lead and team members answer while it is open; so can anyone who may edit compliance in the home. */
export function canRespond(user: RequestUser, row: InspectionAccessRow): boolean {
  return ['IN_PROGRESS', 'RETURNED'].includes(row.status) && (isTeam(user, row) || hasPermission(user.access, 'compliance:edit', row.careHomeId));
}

/** Only the lead, or someone who may edit compliance in the home, submits. */
export function canSubmit(user: RequestUser, row: InspectionAccessRow): boolean {
  return ['IN_PROGRESS', 'RETURNED'].includes(row.status) && (row.leadId === user.id || hasPermission(user.access, 'compliance:edit', row.careHomeId));
}

/** Inspections made before reviewers and approvers existed go straight to anyone who may approve. */
const isLegacyApproval = (row: InspectionAccessRow) => row.status === 'PENDING_REVIEW' && !row.reviewerId;

/** The named reviewer checks the inspection before it goes to the approver. */
export function canReview(user: RequestUser, row: InspectionAccessRow): boolean {
  return row.status === 'PENDING_REVIEW' && !!row.reviewerId && row.reviewerId === user.id;
}

/** The named approver gives the final decision; for older inspections, anyone who may approve and did not do it. */
export function canDecide(user: RequestUser, row: InspectionAccessRow): boolean {
  if (row.status === 'PENDING_APPROVAL') return row.approverId === user.id;
  return isLegacyApproval(row) && hasPermission(user.access, 'compliance:approve', row.careHomeId) && user.id !== row.submittedById && user.id !== row.leadId;
}

/** Whoever is deciding at this step may also send it back. */
export const canReturn = (user: RequestUser, row: InspectionAccessRow): boolean => canReview(user, row) || canDecide(user, row);

/**
 * Who has to be on the team. A one-off trial is the lead's own; every other inspection needs a lead, a reviewer and an
 * approver, three different people. Returns the problem in plain words, or null when the team is fine.
 */
export function teamProblem(type: string, team: { leadId: string; reviewerId?: string | null; approverId?: string | null }): string | null {
  if (type === 'ONE_OFF_TRIAL') return null;
  if (!team.reviewerId) return 'Choose a reviewer.';
  if (!team.approverId) return 'Choose an approver.';
  if (team.reviewerId === team.leadId) return 'The reviewer must be someone other than the lead.';
  if (team.approverId === team.leadId) return 'The approver must be someone other than the lead.';
  if (team.approverId === team.reviewerId) return 'The approver must be someone other than the reviewer.';
  return null;
}

/** The date `steps` repeats after `start`, so a periodic inspection's later copies fall on the right weeks, months or years. */
export function occurrenceDate(start: Date, recurrence: Pick<InspectionRecurrence, 'frequency' | 'interval'>, steps: number): Date {
  const date = new Date(start.getTime());
  const count = recurrence.interval * steps;
  if (recurrence.frequency === 'WEEKLY') date.setUTCDate(date.getUTCDate() + 7 * count);
  else {
    const months = recurrence.frequency === 'MONTHLY' ? count : recurrence.frequency === 'QUARTERLY' ? 3 * count : 12 * count;
    const day = date.getUTCDate();
    date.setUTCDate(1);
    date.setUTCMonth(date.getUTCMonth() + months);
    // The 31st becomes the last day of a shorter month rather than spilling into the next.
    const lastDay = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + 1, 0)).getUTCDate();
    date.setUTCDate(Math.min(day, lastDay));
  }
  return date;
}
