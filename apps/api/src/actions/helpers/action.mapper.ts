import { WORKABLE_ACTION_STATUSES, type CorrectiveActionSummary } from '@growthplug-care/shared-types';

export const ACTION_INCLUDE = {
  careHome: { select: { name: true } },
  owner: { select: { displayName: true } },
  manager: { select: { displayName: true } },
} as const;

/** Only work still to be done can be overdue; waiting for verification is not the owner's delay. */
export function isActionOverdue(row: { status: string; dueDate: Date }, today: Date): boolean {
  return (WORKABLE_ACTION_STATUSES as string[]).includes(row.status) && row.dueDate < today;
}

export function toActionSummary(row: any, today: Date): CorrectiveActionSummary {
  return {
    id: row.id,
    reference: row.reference,
    title: row.title,
    careHomeId: row.careHomeId,
    careHomeName: row.careHome.name,
    sourceType: row.sourceType,
    sourceId: row.sourceId,
    sourceReference: row.sourceReference,
    priority: row.priority,
    riskLevel: row.riskLevel,
    ownerId: row.ownerId,
    ownerName: row.owner?.displayName ?? null,
    managerId: row.managerId,
    managerName: row.manager?.displayName ?? null,
    raisedAt: row.raisedAt.toISOString(),
    dueDate: row.dueDate.toISOString(),
    status: row.status,
    progress: row.progress,
    isOverdue: isActionOverdue(row, today),
  };
}
