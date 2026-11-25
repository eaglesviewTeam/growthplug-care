import type { ChecklistItem, WorkOrderStatus, WorkOrderType } from '@growthplug-care/shared-types';

/** Where a job can go from each status. Verified and cancelled jobs are finished. */
export const NEXT_STATUSES: Record<WorkOrderStatus, WorkOrderStatus[]> = {
  REPORTED: ['ASSIGNED', 'CANCELLED'],
  ASSIGNED: ['ASSIGNED', 'IN_PROGRESS', 'CANCELLED'],
  IN_PROGRESS: ['AWAITING_PARTS', 'COMPLETED', 'CANCELLED'],
  AWAITING_PARTS: ['IN_PROGRESS', 'CANCELLED'],
  COMPLETED: ['VERIFIED', 'IN_PROGRESS'],
  VERIFIED: [],
  CANCELLED: [],
};

export const canMove = (from: WorkOrderStatus, to: WorkOrderStatus): boolean => NEXT_STATUSES[from].includes(to);

export interface TransitionContext {
  type: WorkOrderType;
  from: WorkOrderStatus;
  to: WorkOrderStatus;
  actorId: string;
  assigneeId: string | null;
  /** Written up by whoever completes the job. */
  resolutionNotes?: string | null;
  labourHours?: number | null;
  cost?: number | null;
  checklist?: ChecklistItem[];
  /** Why a job is cancelled, put on hold or sent back. */
  reason?: string | null;
}

/** True once every checklist line has been marked pass or fail. */
export const isChecklistComplete = (checklist: ChecklistItem[]): boolean => checklist.every((item) => item.result === 'PASS' || item.result === 'FAIL');

/** Whether an inspection passed: every line passed. A checklist with no lines passes. */
export const inspectionPassed = (checklist: ChecklistItem[]): boolean => checklist.every((item) => item.result === 'PASS');

/**
 * The reason a move is not allowed, or null when it is. Permissions are checked separately;
 * this holds the rules about the job itself.
 */
export function transitionError(context: TransitionContext): string | null {
  const { from, to } = context;
  if (!canMove(from, to)) return `A job that is ${from.toLowerCase().replace('_', ' ')} cannot be moved to ${to.toLowerCase().replace('_', ' ')}.`;
  const reason = context.reason?.trim() ?? '';
  if (to === 'CANCELLED' && reason.length < 3) return 'Say why the job is being cancelled.';
  if (to === 'AWAITING_PARTS' && reason.length < 3) return 'Say what the job is waiting for.';
  if (from === 'COMPLETED' && to === 'IN_PROGRESS' && reason.length < 3) return 'Say what still needs doing.';
  if (to === 'COMPLETED') {
    if ((context.resolutionNotes?.trim().length ?? 0) < 5) return 'Describe what was done before completing the job.';
    if (context.labourHours === undefined || context.labourHours === null || context.labourHours < 0) return 'Record the hours of work.';
    if (context.cost === undefined || context.cost === null || context.cost < 0) return 'Record the cost, or enter 0 if there was none.';
    if (context.type === 'INSPECTION' && !isChecklistComplete(context.checklist ?? [])) return 'Mark every inspection item as passed or failed.';
  }
  if (to === 'VERIFIED' && context.assigneeId && context.actorId === context.assigneeId) return 'Someone other than the person who did the work must check it.';
  return null;
}
